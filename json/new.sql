-- Generated SQL Script from ER Diagram
-- Diagram: Main Diagram
-- Generated on: 8/6/2025, 8:23:16 PM

-- Table: TEACHER
CREATE TABLE teacher (
    teacher_id VARCHAR(255) PRIMARY KEY,
    t_name VARCHAR(255) NOT NULL
);

-- Table: COURSE
CREATE TABLE course (
    course_id VARCHAR(255) PRIMARY KEY,
    c_name VARCHAR(255) NOT NULL
);

-- Relationship Table: TEACH
CREATE TABLE teacher_course (
    teacher_id INT,
    course_id INT,
    PRIMARY KEY (teacher_id, course_id),
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    FOREIGN KEY (course_id) REFERENCES course(id)
);

