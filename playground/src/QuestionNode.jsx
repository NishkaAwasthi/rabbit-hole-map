import React, { useState, useCallback, useRef, useEffect } from 'react'
import { Handle, Position } from 'reactflow'

const colors = [
  '#c0392b', // dark red
  '#159090', // dark teal
  '#217dbb', // dark blue
  '#5e8c61', // dark sage
  '#bfa600', // dark yellow
  '#b94a48', // dark pink
  '#388e3c', // dark mint/green
  '#1565c0', // darker blue
  '#b9770e', // dark peach
  '#6c3483', // dark lavender
]

const QuestionNode = ({ data, id, selected, xPos, yPos, onDoubleAdd }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [isAnswering, setIsAnswering] = useState(false)
  const [label, setLabel] = useState(data.label)
  const [answer, setAnswer] = useState(data.answer)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showColorDropdown, setShowColorDropdown] = useState(false)
  const nodeRef = useRef(null)

  const handleLabelChange = (e) => {
    setLabel(e.target.value)
  }

  const handleAnswerChange = (e) => {
    setAnswer(e.target.value)
  }

  const handleSave = () => {
    data.onLabelChange(id, label)
    setIsEditing(false)
  }

  const handleSaveAnswer = () => {
    data.onAnswerChange(id, answer)
    setIsAnswering(false)
  }

  const handleColorChange = () => {
    const newColorIndex = (data.colorIndex + 1) % colors.length
    data.onColorChange(id, newColorIndex)
  }

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (nodeRef.current && !nodeRef.current.contains(event.target)) {
        if (isEditing) {
          handleSave()
        }
        if (isAnswering) {
          handleSaveAnswer()
        }
        if (showColorDropdown) {
          setShowColorDropdown(false)
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isEditing, isAnswering, label, answer, showColorDropdown])

  return (
    <div
      ref={nodeRef}
      style={{
        padding: '18px 18px 14px 18px',
        borderRadius: '14px',
        background: colors[data.colorIndex],
        minWidth: '180px',
        maxWidth: '340px',
        boxShadow: selected
          ? '0 0 18px 2px rgba(74,58,255,0.18), 0 2px 8px rgba(0,0,0,0.10)'
          : '0 2px 8px rgba(0,0,0,0.10)',
        border: selected ? '2px solid #4a3aff' : '1.5px solid rgba(0,0,0,0.07)',
        transition: 'box-shadow 0.2s, border 0.2s',
        position: 'relative',
        fontFamily: 'Inter, sans-serif',
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        e.preventDefault()
        if (isEditing || isAnswering) return;
        if (onDoubleAdd) {
          onDoubleAdd(id, data.colorIndex, { x: xPos, y: yPos })
        }
      }}
    >
      {/* Handles - smaller, less visually dominant */}
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: '#fff', border: '2px solid #4a3aff', width: 9, height: 9, top: -7, left: '50%', transform: 'translateX(-50%)', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
        id="top"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: '#fff', border: '2px solid #4a3aff', width: 9, height: 9, bottom: -7, left: '50%', transform: 'translateX(-50%)', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
        id="bottom"
      />
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: '#fff', border: '2px solid #4a3aff', width: 9, height: 9, left: -7, top: '50%', transform: 'translateY(-50%)', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
        id="left"
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: '#fff', border: '2px solid #4a3aff', width: 9, height: 9, right: -7, top: '50%', transform: 'translateY(-50%)', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
        id="right"
      />

      {/* Question Section */}
      <div style={{ marginBottom: isAnswering || isEditing ? 10 : 16 }}>
        {isEditing ? (
          <div style={{ background: 'rgba(255,255,255,0.18)', borderRadius: 8, padding: 6 }}>
            <textarea
              id={`question-label-${id}`}
              name={`question-label-${id}`}
              value={label}
              onChange={handleLabelChange}
              style={{
                width: '100%',
                padding: '8px',
                borderRadius: '6px',
                border: '1.5px solid #e0e0e0',
                marginBottom: '8px',
                minHeight: '54px',
                resize: 'vertical',
                fontSize: 16,
                fontWeight: 600,
                fontFamily: 'inherit',
                background: '#23272f', // dark background
                color: '#f8f8fa',      // light text
                outline: 'none',
              }}
              autoFocus
            />
            <button
              onClick={handleSave}
              style={{
                padding: '5px 14px',
                background: '#4a3aff',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: 14,
                marginRight: 6,
                boxShadow: '0 1px 4px rgba(74,58,255,0.08)',
                transition: 'background 0.15s',
              }}
            >
              Save
            </button>
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              cursor: 'pointer',
              padding: '8px 6px 8px 0',
              borderRadius: '6px',
              background: 'rgba(255,255,255,0.10)',
              fontWeight: 700,
              fontSize: 18,
              color: '#fff',
              lineHeight: 1.35,
              letterSpacing: 0.1,
              minHeight: 32,
              display: 'flex',
              alignItems: 'center',
            }}
            onMouseEnter={() => setShowColorPicker(true)}
            onMouseLeave={() => setShowColorPicker(false)}
          >
            <span
              onClick={() => setIsEditing(true)}
              style={{
                flex: 1,
                paddingRight: '38px',
                wordBreak: 'break-word',
                userSelect: 'text',
              }}
              title="Click to edit"
            >
              {label}
            </span>
            <button
              onClick={() => setIsAnswering(!isAnswering)}
              style={{
                position: 'absolute',
                right: '6px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'rgba(255,255,255,0.18)',
                border: 'none',
                cursor: 'pointer',
                padding: '4px 7px',
                color: '#fff',
                fontSize: '18px',
                borderRadius: 5,
                boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                transition: 'background 0.15s',
                opacity: 0.85,
              }}
              title="Answer"
              onMouseOver={e => e.currentTarget.style.background = '#4a3aff'}
              onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.18)'}
            >
              {isAnswering ? '✕' : '✎'}
            </button>
            {(showColorPicker || selected) && (
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <button
                  onClick={handleColorChange}
                  onDoubleClick={e => { e.stopPropagation(); setShowColorDropdown(v => !v); }}
                  style={{
                    position: 'absolute',
                    right: '38px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'rgba(255,255,255,0.18)',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '4px 7px',
                    color: '#fff',
                    fontSize: '16px',
                    borderRadius: 5,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                    transition: 'background 0.15s',
                    opacity: 0.85,
                    zIndex: 20,
                  }}
                  title="Change color (double-click for palette)"
                  onMouseOver={e => e.currentTarget.style.background = '#4a3aff'}
                  onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.18)'}
                >
                  🎨
                </button>
                {showColorDropdown && (
                  <div style={{
                    position: 'absolute',
                    right: 0,
                    top: 32,
                    background: '#23272f',
                    border: '1.5px solid #4a3aff',
                    borderRadius: 8,
                    padding: 8,
                    display: 'flex',
                    gap: 6,
                    zIndex: 100,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                  }}>
                    {colors.map((color, idx) => (
                      <div
                        key={color}
                        onClick={() => { data.onColorChange(id, idx); setShowColorDropdown(false); }}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: color,
                          border: idx === data.colorIndex ? '2.5px solid #4a3aff' : '2px solid #fff',
                          cursor: 'pointer',
                          boxShadow: idx === data.colorIndex ? '0 0 0 2px #fff' : 'none',
                          transition: 'border 0.15s',
                        }}
                        title={`Select color ${idx + 1}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Answer Section */}
      {data.answer && !isAnswering && (
        <div
          style={{
            padding: '10px 10px 10px 10px',
            background: 'rgba(255,255,255,0.22)',
            borderRadius: '7px',
            marginBottom: '10px',
            color: '#f8f8fa',
            fontSize: 15,
            fontWeight: 500,
            minHeight: 24,
            cursor: 'pointer',
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            border: '1.2px solid rgba(255,255,255,0.13)',
            userSelect: 'text',
          }}
          onClick={() => setIsAnswering(true)}
        >
          {data.answer}
        </div>
      )}

      {/* Answer Editing Section */}
      {isAnswering && (
        <div style={{ background: 'rgba(255,255,255,0.18)', borderRadius: 8, padding: 6 }}>
          <textarea
            id={`question-answer-${id}`}
            name={`question-answer-${id}`}
            value={answer}
            onChange={handleAnswerChange}
            placeholder="Type your answer..."
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: '6px',
              border: '1.5px solid #e0e0e0',
              minHeight: '44px',
              resize: 'vertical',
              fontSize: 15,
              fontFamily: 'inherit',
              background: '#23272f', // dark background
              color: '#f8f8fa',      // light text
              outline: 'none',
              marginBottom: 8,
            }}
            autoFocus
          />
          <button
            onClick={handleSaveAnswer}
            style={{
              padding: '5px 14px',
              background: '#4a3aff',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 14,
              marginRight: 6,
              boxShadow: '0 1px 4px rgba(74,58,255,0.08)',
              transition: 'background 0.15s',
            }}
          >
            Save
          </button>
        </div>
      )}
    </div>
  )
}

export default QuestionNode
