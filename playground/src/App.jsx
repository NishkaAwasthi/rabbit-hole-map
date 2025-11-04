import React, { useEffect, useState, useCallback, useMemo } from 'react'
import ReactFlow, {
  ReactFlowProvider,
  addEdge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
} from 'reactflow'
import 'reactflow/dist/style.css'
import QuestionNode from './QuestionNode'
import { fetchEmbedding } from './utils/embedding'
import { cosineSimilarity } from './utils/similarity'
import { useState as useReactState } from 'react'
import { BezierEdge } from 'reactflow';

// Move handleDoubleAdd above nodeTypes
const handleDoubleAdd = useCallback((sourceId, colorIndex, position) => {
  const newId = idCount.toString();
  setIdCount((count) => count + 1);
  // Offset new node position
  const offset = 120;
  const newPos = {
    x: (position?.x ?? 0) + offset,
    y: (position?.y ?? 0) + offset,
  };
  setNodes((nds) => [
    ...nds,
    {
      id: newId,
      position: newPos,
      data: {
        label: 'new question',
        answer: '',
        colorIndex,
        embedding: null,
        suggestedLinks: [],
        confirmedLinks: [],
        onLabelChange: updateLabel,
        onAnswerChange: updateAnswer,
        onColorChange: updateColor,
      },
      type: 'question',
    },
  ]);
  setEdges((eds) => [
    ...eds,
    { id: `e${sourceId}-${newId}`, source: sourceId, target: newId },
  ]);
}, [idCount, setIdCount, setNodes, setEdges, updateLabel, updateAnswer, updateColor]);

// Move nodeTypes outside the component
const nodeTypes = useMemo(() => ({
  question: (props) => <QuestionNode {...props} onDoubleAdd={handleDoubleAdd} />,
}), [handleDoubleAdd]);

// Register built-in bezier edge type
const edgeTypes = {
  bezier: BezierEdge,
};

const STORAGE_KEY = 'question-flow-data'

const loadSavedData = () => {
  const savedData = localStorage.getItem(STORAGE_KEY)
  if (savedData) {
    try {
      return JSON.parse(savedData)
    } catch (e) {
      console.error('Error loading saved data:', e)
    }
  }
  return null
}

// Custom cleanup control component
const CleanupControl = ({ updateLabel, updateAnswer, updateColor }) => {
  const { getNodes, setNodes, getEdges } = useReactFlow()

  const onCleanup = useCallback(() => {
    const nodes = getNodes()
    const edges = getEdges()
    if (nodes.length === 0) return
    // Identify root node (lowest id as string)
    const rootNode = nodes.reduce((min, n) => (n.id < min.id ? n : min), nodes[0])
    // Arrange root at center, all others in a circle
    const nodePositions = new Map()
    const centerX = window.innerWidth / 2
    const centerY = window.innerHeight / 2
    const baseRadius = 400
    const nodeWidth = 200
    const nodeHeight = 150
    const minSpacing = 50
    nodePositions.set(rootNode.id, { x: centerX, y: centerY })
    const others = nodes.filter(n => n.id !== rootNode.id)
    const angleStep = (2 * Math.PI) / Math.max(others.length, 1)
    others.forEach((node, i) => {
      const angle = i * angleStep
      let x = centerX + Math.cos(angle) * baseRadius
      let y = centerY + Math.sin(angle) * baseRadius
      // Spiral out if overlapping
      let attempts = 0
      while (
        Array.from(nodePositions.values()).some(pos =>
          Math.abs(pos.x - x) < nodeWidth + minSpacing &&
          Math.abs(pos.y - y) < nodeHeight + minSpacing
        ) && attempts < 30
      ) {
        x += Math.cos(angle) * 60
        y += Math.sin(angle) * 60
        attempts++
      }
      nodePositions.set(node.id, { x, y })
    })
    // Set new positions
    const newNodes = nodes.map(node => {
      const position = nodePositions.get(node.id)
      return {
        ...node,
        position: {
          x: position.x,
          y: position.y,
        },
        data: {
          ...node.data,
          onLabelChange: updateLabel,
          onAnswerChange: updateAnswer,
          onColorChange: updateColor,
        },
      }
    })
    setNodes(newNodes)
  }, [getNodes, getEdges, setNodes, updateLabel, updateAnswer, updateColor])

  return (
    <button
      onClick={onCleanup}
      style={{
        padding: '8px 12px',
        borderRadius: 4,
        background: '#4a3aff',
        color: 'white',
        border: 'none',
        cursor: 'pointer',
        fontSize: '12px',
        margin: '0 8px',
      }}
    >
      Cleanup Layout
    </button>
  )
}

export default function App() {
  // Memoize nodeTypes and edgeTypes for React Flow
  const nodeTypes = useMemo(() => ({
    question: QuestionNode,
  }), []);
  const edgeTypes = useMemo(() => ({
    bezier: BezierEdge,
  }), []);
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [idCount, setIdCount] = useState(1)
  const [lastKeyPress, setLastKeyPress] = useState(0)
  const [lastClickTime, setLastClickTime] = useState(0)
  const [suggestedEdges, setSuggestedEdges] = useState([])
  const [aiEnabled, setAiEnabled] = useReactState(true)
  const [bulkInputOpen, setBulkInputOpen] = useState(false)
  const [bulkInputValue, setBulkInputValue] = useState('')
  const SUGGESTION_CONNECTIONS = 3

  // Helper: update embeddings and suggestions for a node
  const updateNodeEmbeddingAndSuggestions = useCallback(async (nodeId, label) => {
    if (!aiEnabled) return;
    const embedding = await fetchEmbedding(label)
    setNodes((nds) => {
      // Compute similarity to all other nodes
      const suggestions = []
      for (const node of nds) {
        if (node.id === nodeId || !node.data.embedding) continue
        const sim = cosineSimilarity(embedding, node.data.embedding)
        if (sim > 0.8) suggestions.push(node.id)
      }
      // Update the node with embedding and suggestions
      return nds.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              data: {
                ...node.data,
                embedding,
                suggestedLinks: suggestions,
                confirmedLinks: node.data.confirmedLinks || [],
                onLabelChange: updateLabel,
                onAnswerChange: updateAnswer,
                onColorChange: updateColor,
              },
            }
          : node
      )
    })
    setSuggestedEdges((prev) => {
      // Remove any old suggestions for this node, add new ones
      const filtered = prev.filter(e => e.source !== nodeId)
      // Use the latest nodes state for suggestions
      let suggestions = []
      setNodes(nds => {
        const node = nds.find(n => n.id === nodeId)
        if (node && node.data.suggestedLinks) {
          suggestions = node.data.suggestedLinks
        }
        return nds
      })
      const newEdges = suggestions.map(targetId => ({
        id: `suggested-${nodeId}-${targetId}`,
        source: nodeId,
        target: targetId,
        style: { stroke: '#aaa', strokeDasharray: '6 4' },
        animated: false,
        data: { suggested: true },
      }))
      return [...filtered, ...newEdges]
    })
  }, [setNodes, setSuggestedEdges, aiEnabled])

  // Update label and trigger embedding/suggestion update
  const updateLabel = useCallback((id, newLabel) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id
          ? {
              ...node,
              data: {
                ...node.data,
                label: newLabel,
                onLabelChange: updateLabel,
                onAnswerChange: updateAnswer,
                onColorChange: updateColor,
              },
            }
          : node
      )
    )
    if (aiEnabled) updateNodeEmbeddingAndSuggestions(id, newLabel)
  }, [setNodes, updateNodeEmbeddingAndSuggestions, aiEnabled])

  const updateAnswer = useCallback((id, newAnswer) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id
          ? {
              ...node,
              data: { 
                ...node.data, 
                answer: newAnswer, 
                onLabelChange: updateLabel, 
                onAnswerChange: updateAnswer,
                onColorChange: updateColor,
              },
            }
          : node
      )
    )
  }, [setNodes, updateLabel])

  const updateColor = useCallback((id, newColorIndex) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id
          ? {
              ...node,
              data: { 
                ...node.data, 
                colorIndex: newColorIndex, 
                onLabelChange: updateLabel, 
                onAnswerChange: updateAnswer,
                onColorChange: updateColor,
              },
            }
          : node
      )
    )
  }, [setNodes, updateLabel, updateAnswer])

  // 1. Refactor addQuestion to NOT trigger suggestions on initial add
  const addQuestion = useCallback(async (sourceId = null, position = null, customLabel = null) => {
    const newId = idCount.toString()
    const label = customLabel || 'new question'
    setIdCount((count) => count + 1)
    setNodes((nds) => [
      ...nds,
      {
        id: newId,
        position: position || {
          x: Math.random() * 300 + 100,
          y: Math.random() * 300 + 100,
        },
        data: {
          label,
          answer: '',
          colorIndex: 0,
          embedding: null, // will be set after label edit
          suggestedLinks: [],
          confirmedLinks: [],
          onLabelChange: updateLabel,
          onAnswerChange: updateAnswer,
          onColorChange: updateColor,
          onDoubleAdd: handleDoubleAdd,
        },
        type: 'question',
      },
    ])
  }, [idCount, setNodes, updateLabel, updateAnswer, updateColor, handleDoubleAdd])

  // 2. Bulk add: ensure all existing nodes have embeddings before suggestions
  const handleBulkAdd = async () => {
    const questions = bulkInputValue
      .split('\n')
      .map(q => q.trim())
      .filter(q => q.length > 0)
    let nextId = idCount
    const newNodes = []
    // Ensure all existing nodes have embeddings
    if (aiEnabled) {
      const nodesWithoutEmbeddings = nodes.filter(node => !node.data.embedding)
      for (const node of nodesWithoutEmbeddings) {
        try {
          const embedding = await fetchEmbedding(node.data.label)
          setNodes(nds => nds.map(n => n.id === node.id ? { ...n, data: { ...n.data, embedding } } : n))
        } catch (error) {
          console.error(`Failed to get embedding for node ${node.id}:`, error)
        }
      }
    }
    // 1. Fetch all embeddings in parallel
    const embeddings = aiEnabled
      ? await Promise.all(questions.map(q => fetchEmbedding(q)))
      : questions.map(() => null)
    // 2. Create new nodes with embeddings
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      const newId = nextId.toString()
      newNodes.push({
        id: newId,
        position: {
          x: Math.random() * 300 + 100,
          y: Math.random() * 300 + 100,
        },
        data: {
          label: q,
          answer: '',
          colorIndex: 0,
          embedding: embeddings[i],
          suggestedLinks: [], // will fill in next
          confirmedLinks: [],
          onLabelChange: updateLabel,
          onAnswerChange: updateAnswer,
          onColorChange: updateColor,
          onDoubleAdd: handleDoubleAdd,
        },
        type: 'question',
      })
      nextId++
    }
    // 3. Compute suggestions for all new nodes
    if (aiEnabled) {
      for (let i = 0; i < newNodes.length; i++) {
        const thisNode = newNodes[i]
        const thisEmbedding = thisNode.data.embedding
        if (!thisEmbedding) continue
        // Only compare to existing nodes (now guaranteed to have embeddings)
        const sims = nodes
          .filter(n => n.data.embedding)
          .map(n => ({
            id: n.id,
            sim: cosineSimilarity(thisEmbedding, n.data.embedding),
            pos: n.position
          }))
        sims.sort((a, b) => b.sim - a.sim)
        const topSim = sims.filter(s => s.sim > 0.6).slice(0, SUGGESTION_CONNECTIONS)
        let filled = [...topSim]
        if (filled.length < SUGGESTION_CONNECTIONS) {
          const remaining = sims.filter(s => !filled.some(f => f.id === s.id))
          const px = thisNode.position.x
          const py = thisNode.position.y
          remaining.sort((a, b) => {
            const da = (a.pos.x - px) ** 2 + (a.pos.y - py) ** 2
            const db = (b.pos.x - px) ** 2 + (b.pos.y - py) ** 2
            return da - db
          })
          filled = [...filled, ...remaining.slice(0, SUGGESTION_CONNECTIONS - filled.length)]
        }
        thisNode.data.suggestedLinks = filled.map(s => s.id)
      }
    } else {
      for (let i = 0; i < newNodes.length; i++) {
        const thisNode = newNodes[i]
        const px = thisNode.position.x
        const py = thisNode.position.y
        const candidates = nodes
        const nearest = candidates
          .map(n => ({
            id: n.id,
            dist: (n.position.x - px) ** 2 + (n.position.y - py) ** 2
          }))
          .sort((a, b) => a.dist - b.dist)
          .slice(0, SUGGESTION_CONNECTIONS)
          .map(n => n.id)
        thisNode.data.suggestedLinks = nearest
      }
    }
    setNodes(nds => [...nds, ...newNodes])
    setIdCount(nextId)
    setBulkInputValue('')
    setBulkInputOpen(false)
    if (aiEnabled) {
      setSuggestedEdges(prev => [
        ...prev,
        ...newNodes.flatMap(node =>
          (node.data.suggestedLinks || []).map(targetId => ({
            id: `suggested-${node.id}-${targetId}`,
            source: node.id,
            target: targetId,
            style: { stroke: '#aaa', strokeDasharray: '6 4' },
            animated: false,
            data: { suggested: true },
          }))
        )
      ])
    }
    setTimeout(() => {
      setNodes(nds => {
        newNodes.forEach(thisNode => {
          (thisNode.data.suggestedLinks || []).forEach(targetId => {
            setEdges(eds => {
              const exists = eds.some(e =>
                (e.source === thisNode.id && e.target === targetId) ||
                (e.source === targetId && e.target === thisNode.id)
              )
              if (!exists) {
                return [...eds, { id: `e${thisNode.id}-${targetId}`, source: thisNode.id, target: targetId }]
              }
              return eds
            })
          })
        })
        return nds
      })
    }, 0)
  }

  // Modified addQuestion to accept a label
  const onConnect = useCallback((params) => {
    setEdges((eds) => addEdge(params, eds))
  }, [setEdges])

  // Handle double click on background
  const onPaneClick = useCallback((event) => {
    if (event.target.classList.contains('react-flow__pane')) {
      const now = Date.now()
      if (now - lastClickTime < 300) {
        const { clientX, clientY } = event
        const reactFlowBounds = event.target.getBoundingClientRect()
        const position = {
          x: clientX - reactFlowBounds.left,
          y: clientY - reactFlowBounds.top,
        }
        addQuestion(null, position)
      }
      setLastClickTime(now)
    }
  }, [lastClickTime, addQuestion])

  // Handle double Enter press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
        const now = Date.now()
        if (now - lastKeyPress < 300) {
          addQuestion()
        }
        setLastKeyPress(now)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lastKeyPress, addQuestion])

  // Initialize with first question
  useEffect(() => {
    const savedData = loadSavedData()
    if (savedData) {
      setNodes(
        savedData.nodes.map(node => ({
          ...node,
          data: {
            ...node.data,
            onLabelChange: updateLabel,
            onAnswerChange: updateAnswer,
            onColorChange: updateColor,
          }
        }))
      )
      setEdges(savedData.edges)
      setIdCount(savedData.idCount)
    } else {
      setNodes([{
        id: '1',
        position: { x: 250, y: 150 },
        data: {
          label: 'What do we want to learn more about today?',
          answer: '',
          colorIndex: 0,
          onLabelChange: updateLabel,
          onAnswerChange: updateAnswer,
          onColorChange: updateColor,
          onDoubleAdd: handleDoubleAdd,
        },
        type: 'question',
      }])
      setEdges([])
      setIdCount(2)
    }
  }, [updateLabel, updateAnswer, updateColor, handleDoubleAdd])

  // Add embeddings to existing nodes if AI is enabled and they don't have embeddings
  useEffect(() => {
    const addEmbeddingsToExistingNodes = async () => {
      if (!aiEnabled) return
      
      const nodesWithoutEmbeddings = nodes.filter(node => !node.data.embedding)
      if (nodesWithoutEmbeddings.length === 0) return
      
      console.log(`Adding embeddings to ${nodesWithoutEmbeddings.length} existing nodes`)
      
      for (const node of nodesWithoutEmbeddings) {
        try {
          const embedding = await fetchEmbedding(node.data.label)
          setNodes(nds => nds.map(n => 
            n.id === node.id 
              ? { ...n, data: { ...n.data, embedding } }
              : n
          ))
        } catch (error) {
          console.error(`Failed to get embedding for node ${node.id}:`, error)
        }
      }
    }
    
    addEmbeddingsToExistingNodes()
  }, [nodes, aiEnabled])

  // Save data whenever it changes
  useEffect(() => {
    const dataToSave = {
      nodes,
      edges,
      idCount,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave))
  }, [nodes, edges, idCount])

  // Confirm a suggested link
  const confirmSuggestedLink = useCallback((sourceId, targetId) => {
    // Add a solid edge
    setEdges((eds) => [
      ...eds,
      { id: `e${sourceId}-${targetId}`, source: sourceId, target: targetId },
    ])
    // Remove from suggestedEdges
    setSuggestedEdges((prev) => prev.filter(e => !(e.source === sourceId && e.target === targetId)))
    // Update node's confirmedLinks
    setNodes((nds) => nds.map(node =>
      node.id === sourceId
        ? {
            ...node,
            data: {
              ...node.data,
              confirmedLinks: [...(node.data.confirmedLinks || []), targetId],
              suggestedLinks: (node.data.suggestedLinks || []).filter(id => id !== targetId),
              onLabelChange: updateLabel,
              onAnswerChange: updateAnswer,
              onColorChange: updateColor,
            },
          }
        : node
    ))
  }, [setEdges, setSuggestedEdges, setNodes, updateLabel, updateAnswer, updateColor])

  // Render suggested links as dashed edges
  const allEdges = [...edges, ...suggestedEdges]

  // UI for suggestion confirmation
  const renderSuggestionPopups = () => {
    return nodes.flatMap(node => {
      if (!node.data.suggestedLinks || node.data.suggestedLinks.length === 0) return []
      return node.data.suggestedLinks.map(targetId => {
        const targetNode = nodes.find(n => n.id === targetId)
        if (!targetNode) return null
        return (
          <div key={`suggestion-${node.id}-${targetId}`} style={{
            position: 'absolute',
            left: node.position.x + 180,
            top: node.position.y,
            background: '#fff',
            color: '#222',
            border: '1.5px solid #aaa',
            borderRadius: 8,
            padding: '10px 16px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.10)',
            zIndex: 1000,
            minWidth: 180,
          }}>
            <div style={{ marginBottom: 8 }}>
              <b>This question seems related to:</b><br />
              <span style={{ color: '#4a3aff', fontWeight: 600 }}>{targetNode.data.label}</span>
            </div>
            <button
              onClick={() => confirmSuggestedLink(node.id, targetId)}
              style={{
                background: '#4a3aff',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '6px 14px',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 15,
              }}
            >
              Confirm
            </button>
          </div>
        )
      })
    })
  }

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={allEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          defaultEdgeOptions={{
            type: 'bezier',
            animated: false,
            style: { stroke: '#b1b1b7' },
            curvature: 0.8,
          }}
          connectionMode="loose"
          connectionRadius={20}
          snapToGrid={true}
          snapGrid={[15, 15]}
          onPaneClick={onPaneClick}
        >
          <Background />
          <Controls>
            <CleanupControl updateLabel={updateLabel} updateAnswer={updateAnswer} updateColor={updateColor} />
            <button
              onClick={() => setAiEnabled((v) => !v)}
              style={{
                marginLeft: 8,
                padding: '8px 12px',
                borderRadius: 4,
                background: aiEnabled ? '#4a3aff' : '#aaa',
                color: 'white',
                border: 'none',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 600,
                boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                transition: 'background 0.15s',
              }}
              title="Toggle AI Suggestions"
            >
              {aiEnabled ? 'AI Suggestions: ON' : 'AI Suggestions: OFF'}
            </button>
          </Controls>
          <MiniMap />
          {renderSuggestionPopups()}
        </ReactFlow>

        <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            onClick={() => addQuestion(null)}
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              background: '#4a3aff',
              color: 'white',
              border: 'none',
              fontWeight: 'bold',
              fontSize: '15px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
              cursor: 'pointer',
            }}
          >
            🧠 I have a new question
          </button>
          <button
            onClick={() => setBulkInputOpen(true)}
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              background: '#fff',
              color: '#4a3aff',
              border: '2px solid #4a3aff',
              fontWeight: 'bold',
              fontSize: '15px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
              cursor: 'pointer',
            }}
          >
            ➕ Bulk Add Questions
          </button>
          {bulkInputOpen && (
            <div style={{
              marginTop: 8,
              background: '#fff',
              border: '2px solid #4a3aff',
              borderRadius: 10,
              padding: 18,
              boxShadow: '0 2px 12px rgba(0,0,0,0.10)',
              zIndex: 1000,
              minWidth: 320,
              maxWidth: 400,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}>
              <textarea
                value={bulkInputValue}
                onChange={e => setBulkInputValue(e.target.value)}
                placeholder="Paste or type one question per line..."
                rows={6}
                style={{
                  width: '100%',
                  borderRadius: 6,
                  border: '1.5px solid #4a3aff',
                  padding: 10,
                  fontSize: 15,
                  fontFamily: 'inherit',
                  resize: 'vertical',
                  outline: 'none',
                }}
                autoFocus
              />
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setBulkInputOpen(false)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 6,
                    background: '#aaa',
                    color: 'white',
                    border: 'none',
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkAdd}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 6,
                    background: '#4a3aff',
                    color: 'white',
                    border: 'none',
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                  disabled={!bulkInputValue.trim()}
                >
                  Add All
                </button>
              </div>
            </div>
          )}
        </div>
      </ReactFlowProvider>
    </div>
  )
}
