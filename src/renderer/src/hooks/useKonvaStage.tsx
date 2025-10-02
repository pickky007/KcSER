import { useRef, useCallback, useState, useEffect } from 'react'
import Konva from 'konva'
import { debounce } from 'lodash'
import { type DiagramComponent } from '@shared/models/types'

interface UseKonvaStageProps {
  containerRef: React.RefObject<HTMLDivElement>
  selectedComponent: DiagramComponent | null
  setSelectedComponent: (component: DiagramComponent | null) => void
}

/**
 * Custom hook สำหรับการจัดการ Konva Stage
 * รับผิดชอบ: การสร้าง stage, layers, transformer และการจัดการ events พื้นฐาน
 */
export function useKonvaStage({
  containerRef,
  selectedComponent,
  setSelectedComponent
}: UseKonvaStageProps) {
  // ===== Refs =====
  const stageRef = useRef<Konva.Stage | null>(null)
  const layerRef = useRef<Konva.Layer | null>(null)
  const anchorLayerRef = useRef<Konva.Layer | null>(null)
  const trRef = useRef<Konva.Transformer | null>(null)

  // ===== State =====
  const [scale, setScale] = useState(1)
  const [isReady, setIsReady] = useState(false)

  // ===== Stage Initialization =====
  const initializeStage = useCallback(() => {
    if (!containerRef.current || stageRef.current) return

    const containerRect = containerRef.current.getBoundingClientRect()

    // สร้าง Konva Stage
    const stage = new Konva.Stage({
      container: containerRef.current,
      width: containerRect.width,
      height: containerRect.height
    })

    // สร้าง Layers
    const mainLayer = new Konva.Layer()
    const anchorLayer = new Konva.Layer()

    // สร้าง Transformer
    const transformer = new Konva.Transformer({
      ignoreStroke: true,
      enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right']
    })

    // เพิ่ม layers เข้า stage
    stage.add(mainLayer)
    stage.add(anchorLayer)
    mainLayer.add(transformer)

    // เก็บ references
    stageRef.current = stage
    layerRef.current = mainLayer
    anchorLayerRef.current = anchorLayer
    trRef.current = transformer

    setIsReady(true)

    // เพิ่ม event listeners
    setupStageEvents(stage, mainLayer, anchorLayer, transformer)

    console.log('✅ Konva Stage initialized successfully')
  }, [containerRef])

  // ===== Stage Events Setup =====
  const setupStageEvents = useCallback(
    async (
      stage: Konva.Stage,
      mainLayer: Konva.Layer,
      anchorLayer: Konva.Layer,
      transformer: Konva.Transformer
    ) => {
      // Click event - สำหรับการเลือก/ยกเลิกการเลือก objects
      const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
        const target = e.target

        // ถ้าคลิกที่เส้นเชื่อม
        if (target.name() === 'connection-line') {
          setSelectedComponent(null)
          transformer.nodes([target])
          mainLayer.draw()
          return
        }

        // ถ้าคลิกที่พื้นที่ว่าง
        if (target === stage) {
          setSelectedComponent(null)
          transformer.nodes([])
          hideAllAnchors(anchorLayer)
          mainLayer.draw()
          anchorLayer.draw()
        }
      }

      // Wheel event สำหรับ zoom
      const handleWheel = (e: WheelEvent) => {
        e.preventDefault()

        const oldScale = stage.scaleX()
        const pointer = stage.getPointerPosition()

        if (!pointer) return

        const mousePointTo = {
          x: (pointer.x - stage.x()) / oldScale,
          y: (pointer.y - stage.y()) / oldScale
        }

        const scaleBy = 1.05
        const direction = e.deltaY > 0 ? -1 : 1
        const minScale = 0.1
        const maxScale = 3
        const newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy

        // ตรวจสอบขีดจำกัด scale
        if (newScale < minScale || newScale > maxScale) return

        stage.scale({ x: newScale, y: newScale })

        const newPos = {
          x: pointer.x - mousePointTo.x * newScale,
          y: pointer.y - mousePointTo.y * newScale
        }

        stage.position(newPos)
        setScale(newScale)
      }

      // Resize event
      const handleResize = debounce(() => {
        if (!containerRef.current) return

        const containerRect = containerRef.current.getBoundingClientRect()
        stage.size({
          width: containerRect.width,
          height: containerRect.height
        })

        mainLayer.draw()
        anchorLayer.draw()
      }, 200)

      // เพิ่ม event listeners
      stage.on('click', handleStageClick)

      const container = stage.container()
      container.addEventListener('wheel', handleWheel)

      //   window.addEventListener('resize', handleResize)

      const resizeObserver = new ResizeObserver(handleResize)
      //   resizeObserver.observe(containerRef.current!)

      // Cleanup function
      return () => {
        stage.off('click', handleStageClick)
        container.removeEventListener('wheel', handleWheel)
        window.removeEventListener('resize', handleResize)
        resizeObserver.disconnect()
      }
    },
    [containerRef, setSelectedComponent]
  )

  // ===== Utility Functions =====
  const hideAllAnchors = useCallback((anchorLayer: Konva.Layer) => {
    const anchors = anchorLayer.find('Circle')
    anchors.forEach((anchor) => {
      if (anchor instanceof Konva.Circle) {
        anchor.visible(false)
      }
    })
    anchorLayer.draw()
  }, [])

  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    // Implementation moved to setupStageEvents
  }, [])

  const handleKeyPress = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()

        if (selectedComponent && trRef.current) {
          // Emit delete event - จะถูกจัดการโดย useShapeManagement
          const deleteEvent = new CustomEvent('deleteSelectedShape', {
            detail: { component: selectedComponent }
          })
          window.dispatchEvent(deleteEvent)
        }
      }

      if (e.key === 'Escape') {
        setSelectedComponent(null)
        if (trRef.current) {
          trRef.current.nodes([])
          layerRef.current?.draw()
        }
      }
    },
    [selectedComponent]
  )

  // ===== Cleanup Effect =====
  useEffect(() => {
    return () => {
      if (stageRef.current) {
        stageRef.current.destroy()
        stageRef.current = null
        layerRef.current = null
        anchorLayerRef.current = null
        trRef.current = null
      }
    }
  }, [])

  return {
    stageRef,
    layerRef,
    anchorLayerRef,
    trRef,
    scale,
    isReady,
    initializeStage,
    handleStageClick,
    handleKeyPress
  }
}
