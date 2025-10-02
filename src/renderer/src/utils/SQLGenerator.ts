import {
  type Diagram,
  type Connection,
  type Entity,
  type Relationship,
  type Attribute,
  isEntity,
  isRelationship,
  isAttribute
} from '@shared/models/types'

interface SQLGeneratorOptions {
  diagram: Diagram
  connections: Connection[]
  databaseType?: 'mysql' | 'postgresql' | 'sqlite'
  includeComments?: boolean
  includeSampleData?: boolean
}

/**
 * SQLGenerator - Utility class สำหรับแปลง ER Diagram เป็น SQL scripts
 */
export class SQLGenerator {
  private diagram: Diagram
  private connections: Connection[]
  private databaseType: 'mysql' | 'postgresql' | 'sqlite'
  private includeComments: boolean
  private includeSampleData: boolean

  constructor(options: SQLGeneratorOptions) {
    this.diagram = options.diagram
    this.connections = options.connections
    this.databaseType = options.databaseType || 'mysql'
    this.includeComments = options.includeComments ?? true
    this.includeSampleData = options.includeSampleData ?? false
  }

  /**
   * สร้าง SQL script แบบสมบูรณ์
   */
  generateSQL(): string {
    let sql = this.generateHeader()

    sql += this.generateDropStatements()
    sql += this.generateCreateTables()
    sql += this.generateRelationshipTables()
    sql += this.generateConstraints()
    sql += this.generateIndexes()

    if (this.includeSampleData) {
      sql += this.generateSampleData()
    }

    sql += this.generateFooter()

    return sql
  }

  /**
   * สร้าง header ของ SQL script
   */
  private generateHeader(): string {
    const timestamp = new Date().toLocaleString()

    return `-- ===================================
-- Generated SQL Script from ER Diagram
-- ===================================
-- Diagram: ${this.diagram.name}
-- Description: ${this.diagram.description || 'No description provided'}
-- Generated on: ${timestamp}
-- Database Type: ${this.databaseType.toUpperCase()}
-- Total Entities: ${this.diagram.entities.length}
-- Total Relationships: ${this.diagram.relationships.length}
-- Total Attributes: ${this.diagram.attributes.length}
-- ===================================

${this.getDatabaseSpecificSettings()}

`
  }

  /**
   * สร้าง DROP statements
   */
  private generateDropStatements(): string {
    if (!this.includeComments) return ''

    let sql = '-- Drop existing tables (uncomment if needed)\n'

    // Drop relationship tables first
    this.diagram.relationships.forEach((relationship) => {
      if (relationship.connectedEntities.length >= 2) {
        const tableName = this.generateRelationshipTableName(relationship)
        sql += `-- DROP TABLE IF EXISTS ${tableName};\n`
      }
    })

    // Then drop entity tables
    this.diagram.entities.forEach((entity) => {
      const tableName = this.sanitizeName(entity.name)
      sql += `-- DROP TABLE IF EXISTS ${tableName};\n`
    })

    return sql + '\n'
  }

  /**
   * สร้าง CREATE TABLE statements สำหรับ entities
   */
  private generateCreateTables(): string {
    let sql = '-- ===================================\n'
    sql += '-- Entity Tables\n'
    sql += '-- ===================================\n\n'

    this.diagram.entities.forEach((entity) => {
      sql += this.generateEntityTable(entity)
      sql += '\n'
    })

    return sql
  }

  /**
   * สร้าง CREATE TABLE สำหรับ entity เดียว
   */
  private generateEntityTable(entity: Entity): string {
    const tableName = this.sanitizeName(entity.name)
    const entityAttributes = this.getEntityAttributes(entity.id)

    let sql = `-- Table: ${entity.name}\n`
    sql += `CREATE TABLE ${tableName} (\n`

    const columns: string[] = []

    // เพิ่ม ID column เริ่มต้นถ้าไม่มี attributes
    if (entityAttributes.length === 0) {
      columns.push(
        `    ${this.sanitizeName(entity.name)}_id ${this.getIdDataType()} PRIMARY KEY ${this.getAutoIncrementSyntax()}`
      )
    } else {
      // เพิ่ม columns จาก attributes
      entityAttributes.forEach((attr, index) => {
        const columnDef = this.generateColumnDefinition(attr, entity)
        columns.push(`    ${columnDef}`)
      })

      // เพิ่ม ID column ถ้าไม่มี primary key
      const hasPrimaryKey = entityAttributes.some((attr) => attr.isPrimaryKey)
      if (!hasPrimaryKey) {
        columns.unshift(
          `    ${this.sanitizeName(entity.name)}_id ${this.getIdDataType()} PRIMARY KEY ${this.getAutoIncrementSyntax()}`
        )
      }
    }

    sql += columns.join(',\n')
    sql += '\n)'

    // เพิ่ม table options ตาม database type
    sql += this.getTableOptions()
    sql += ';\n'

    return sql
  }

  /**
   * สร้าง column definition
   */
  private generateColumnDefinition(attribute: Attribute, entity: Entity): string {
    const columnName = this.sanitizeName(attribute.name)
    const dataType = this.mapDataType(attribute.dataType)

    let definition = `${columnName} ${dataType}`

    // เพิ่ม constraints
    if (attribute.isPrimaryKey) {
      definition += ' PRIMARY KEY'
      if (this.isNumericType(attribute.dataType)) {
        definition += ` ${this.getAutoIncrementSyntax()}`
      }
    } else {
      definition += ' NOT NULL'
    }

    // เพิ่ม comment สำหรับ special attributes
    if (this.includeComments) {
      const comments: string[] = []

      if (attribute.isDerived) comments.push('Derived')
      if (attribute.isMultiValue) comments.push('Multi-value')

      if (comments.length > 0) {
        definition += ` -- ${comments.join(', ')}`
      }
    }

    return definition
  }

  /**
   * สร้าง relationship tables สำหรับ many-to-many relationships
   */
  private generateRelationshipTables(): string {
    let sql = '-- ===================================\n'
    sql += '-- Relationship Tables\n'
    sql += '-- ===================================\n\n'

    this.diagram.relationships.forEach((relationship) => {
      if (relationship.connectedEntities.length >= 2) {
        sql += this.generateRelationshipTable(relationship)
        sql += '\n'
      }
    })

    return sql
  }

  /**
   * สร้าง relationship table
   */
  private generateRelationshipTable(relationship: Relationship): string {
    const tableName = this.generateRelationshipTableName(relationship)
    const connectedEntities = relationship.connectedEntities
      .map((id) => this.diagram.entities.find((e) => e.id === id))
      .filter((e) => e !== undefined) as Entity[]

    if (connectedEntities.length < 2) return ''

    let sql = `-- Relationship Table: ${relationship.name}\n`
    sql += `CREATE TABLE ${tableName} (\n`

    const columns: string[] = []
    const foreignKeys: string[] = []

    // สร้าง foreign key columns
    connectedEntities.forEach((entity) => {
      const entityName = this.sanitizeName(entity.name)
      const columnName = `${entityName}_id`

      columns.push(`    ${columnName} ${this.getIdDataType()} NOT NULL`)
      foreignKeys.push(`    FOREIGN KEY (${columnName}) REFERENCES ${entityName}(${entityName}_id)`)
    })

    // เพิ่ม relationship attributes ถ้ามี
    const relationshipAttributes = this.getRelationshipAttributes(relationship.id)
    relationshipAttributes.forEach((attr) => {
      const columnDef = this.generateColumnDefinition(attr, {} as Entity)
      columns.push(`    ${columnDef.replace(' NOT NULL', '')}`) // Relationship attributes ไม่จำเป็นต้อง NOT NULL
    })

    // Primary key (composite)
    const pkColumns = connectedEntities.map((e) => `${this.sanitizeName(e.name)}_id`)
    columns.push(`    PRIMARY KEY (${pkColumns.join(', ')})`)

    sql += columns.join(',\n')

    // เพิ่ม foreign key constraints
    if (foreignKeys.length > 0) {
      sql += ',\n' + foreignKeys.join(',\n')
    }

    sql += '\n)' + this.getTableOptions() + ';\n'

    return sql
  }

  /**
   * สร้าง additional constraints
   */
  private generateConstraints(): string {
    let sql = '-- ===================================\n'
    sql += '-- Additional Constraints\n'
    sql += '-- ===================================\n\n'

    // เพิ่ม unique constraints, check constraints อื่นๆ
    this.diagram.entities.forEach((entity) => {
      const entityAttributes = this.getEntityAttributes(entity.id)
      const tableName = this.sanitizeName(entity.name)

      // Unique constraints สำหรับ attributes ที่ควรจะ unique
      entityAttributes.forEach((attr) => {
        if (
          attr.name.toLowerCase().includes('email') ||
          attr.name.toLowerCase().includes('username')
        ) {
          sql += `ALTER TABLE ${tableName} ADD CONSTRAINT uk_${tableName}_${this.sanitizeName(attr.name)} UNIQUE (${this.sanitizeName(attr.name)});\n`
        }
      })
    })

    return sql + '\n'
  }

  /**
   * สร้าง indexes
   */
  private generateIndexes(): string {
    let sql = '-- ===================================\n'
    sql += '-- Indexes\n'
    sql += '-- ===================================\n\n'

    this.diagram.entities.forEach((entity) => {
      const tableName = this.sanitizeName(entity.name)
      const entityAttributes = this.getEntityAttributes(entity.id)

      // สร้าง indexes สำหรับ foreign key columns และ frequently queried columns
      entityAttributes.forEach((attr) => {
        if (
          attr.name.toLowerCase().includes('name') ||
          attr.name.toLowerCase().includes('code') ||
          attr.name.toLowerCase().includes('status')
        ) {
          sql += `CREATE INDEX idx_${tableName}_${this.sanitizeName(attr.name)} ON ${tableName}(${this.sanitizeName(attr.name)});\n`
        }
      })
    })

    return sql + '\n'
  }

  /**
   * สร้าง sample data
   */
  private generateSampleData(): string {
    if (!this.includeSampleData) return ''

    let sql = '-- ===================================\n'
    sql += '-- Sample Data\n'
    sql += '-- ===================================\n\n'

    this.diagram.entities.forEach((entity) => {
      sql += this.generateSampleDataForEntity(entity)
    })

    return sql + '\n'
  }

  /**
   * สร้าง sample data สำหรับ entity
   */
  private generateSampleDataForEntity(entity: Entity): string {
    const tableName = this.sanitizeName(entity.name)
    const entityAttributes = this.getEntityAttributes(entity.id)

    if (entityAttributes.length === 0) return ''

    let sql = `-- Sample data for ${entity.name}\n`

    const columns = entityAttributes
      .filter((attr) => !attr.isPrimaryKey || !this.isNumericType(attr.dataType))
      .map((attr) => this.sanitizeName(attr.name))

    const values = columns.map((col) => {
      // Generate sample values based on column name
      if (col.includes('name')) return "'Sample Name'"
      if (col.includes('email')) return "'sample@example.com'"
      if (col.includes('date')) return "'2024-01-01'"
      if (col.includes('status')) return "'active'"
      return "'sample_value'"
    })

    if (columns.length > 0) {
      sql += `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES\n`
      sql += `    (${values.join(', ')}),\n`
      sql += `    (${values.map((v) => v.replace('sample', 'sample2')).join(', ')});\n\n`
    }

    return sql
  }

  /**
   * สร้าง footer
   */
  private generateFooter(): string {
    return `-- ===================================
-- End of Generated SQL Script
-- Total Lines: ${this.generateSQL().split('\n').length}
-- ===================================\n`
  }

  // ===== Helper Methods =====

  /**
   * หา attributes ที่เชื่อมกับ entity
   */
  private getEntityAttributes(entityId: string): Attribute[] {
    return this.diagram.attributes.filter((attr) =>
      this.connections.some(
        (conn) =>
          (conn.startObjectId === attr.id && conn.endObjectId === entityId) ||
          (conn.startObjectId === entityId && conn.endObjectId === attr.id)
      )
    )
  }

  /**
   * หา attributes ที่เชื่อมกับ relationship
   */
  private getRelationshipAttributes(relationshipId: string): Attribute[] {
    return this.diagram.attributes.filter((attr) =>
      this.connections.some(
        (conn) =>
          (conn.startObjectId === attr.id && conn.endObjectId === relationshipId) ||
          (conn.startObjectId === relationshipId && conn.endObjectId === attr.id)
      )
    )
  }

  /**
   * สร้างชื่อ table สำหรับ relationship
   */
  private generateRelationshipTableName(relationship: Relationship): string {
    const connectedEntities = relationship.connectedEntities
      .map((id) => this.diagram.entities.find((e) => e.id === id))
      .filter((e) => e !== undefined)
      .map((e) => this.sanitizeName(e!.name))

    if (connectedEntities.length >= 2) {
      return connectedEntities.join('_')
    }

    return this.sanitizeName(relationship.name)
  }

  /**
   * แปลง data type ให้เหมาะกับ database
   */
  private mapDataType(dataType: string): string {
    const type = dataType.toLowerCase()

    switch (this.databaseType) {
      case 'mysql':
        return this.getMySQLDataType(type)
      case 'postgresql':
        return this.getPostgreSQLDataType(type)
      case 'sqlite':
        return this.getSQLiteDataType(type)
      default:
        return this.getMySQLDataType(type)
    }
  }

  private getMySQLDataType(type: string): string {
    switch (type) {
      case 'int':
      case 'integer':
        return 'INT'
      case 'string':
      case 'varchar':
        return 'VARCHAR(255)'
      case 'text':
        return 'TEXT'
      case 'date':
        return 'DATE'
      case 'datetime':
        return 'DATETIME'
      case 'boolean':
      case 'bool':
        return 'BOOLEAN'
      case 'decimal':
      case 'float':
        return 'DECIMAL(10,2)'
      case 'money':
        return 'DECIMAL(15,2)'
      default:
        return 'VARCHAR(255)'
    }
  }

  private getPostgreSQLDataType(type: string): string {
    switch (type) {
      case 'int':
      case 'integer':
        return 'INTEGER'
      case 'string':
      case 'varchar':
        return 'VARCHAR(255)'
      case 'text':
        return 'TEXT'
      case 'date':
        return 'DATE'
      case 'datetime':
        return 'TIMESTAMP'
      case 'boolean':
      case 'bool':
        return 'BOOLEAN'
      case 'decimal':
      case 'float':
        return 'DECIMAL(10,2)'
      case 'money':
        return 'MONEY'
      default:
        return 'VARCHAR(255)'
    }
  }

  private getSQLiteDataType(type: string): string {
    switch (type) {
      case 'int':
      case 'integer':
        return 'INTEGER'
      case 'string':
      case 'varchar':
      case 'text':
        return 'TEXT'
      case 'date':
      case 'datetime':
        return 'TEXT' // SQLite stores dates as TEXT
      case 'boolean':
      case 'bool':
        return 'INTEGER' // SQLite uses INTEGER for boolean
      case 'decimal':
      case 'float':
      case 'money':
        return 'REAL'
      default:
        return 'TEXT'
    }
  }

  private getIdDataType(): string {
    switch (this.databaseType) {
      case 'postgresql':
        return 'SERIAL'
      case 'sqlite':
        return 'INTEGER'
      default:
        return 'INT'
    }
  }

  private getAutoIncrementSyntax(): string {
    switch (this.databaseType) {
      case 'mysql':
        return 'AUTO_INCREMENT'
      case 'postgresql':
        return '' // SERIAL already includes auto-increment
      case 'sqlite':
        return 'AUTOINCREMENT'
      default:
        return 'AUTO_INCREMENT'
    }
  }

  private getTableOptions(): string {
    switch (this.databaseType) {
      case 'mysql':
        return ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
      default:
        return ''
    }
  }

  private getDatabaseSpecificSettings(): string {
    switch (this.databaseType) {
      case 'mysql':
        return 'SET FOREIGN_KEY_CHECKS = 0;\nSET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";\nSET time_zone = "+00:00";\n'
      case 'postgresql':
        return "SET client_encoding = 'UTF8';\nSET standard_conforming_strings = on;\n"
      default:
        return ''
    }
  }

  private sanitizeName(name: string): string {
    return name
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
      .replace(/^(\d)/, '_$1') // ไม่ให้ขึ้นต้นด้วยตัวเลข
  }

  private isNumericType(dataType: string): boolean {
    const numericTypes = ['int', 'integer', 'decimal', 'float', 'number']
    return numericTypes.includes(dataType.toLowerCase())
  }
}
