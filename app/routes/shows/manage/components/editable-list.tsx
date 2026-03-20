import React, { useState, useEffect, useRef } from 'react';
import { Form, Button } from 'react-bootstrap';
import { FaTrash, FaGripVertical, FaArrowUp, FaArrowDown } from 'react-icons/fa';
import { parsePerformanceTime, formatTotalRuntime } from '../utils/performance-time';

interface EditableListProps {
  items: string[];
  onChange: (items: string[]) => void;
  onDirtyStateChange: (isDirty: boolean) => void;
  times?: string[];
  onTimesChange?: (times: string[]) => void;
}

export function EditableList({ items, onChange, onDirtyStateChange, times, onTimesChange }: EditableListProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [localTimes, setLocalTimes] = useState<string[]>(times ?? []);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalTimes(times ?? []);
  }, [times]);

  useEffect(() => {
    if (editingIndex !== null && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingIndex]);

  const handleAddItem = () => {
    const newItems = [...items, ''];
    onChange(newItems);
    onDirtyStateChange(true);
    setEditingIndex(newItems.length - 1);
  };

  const handleDeleteItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index);
    onChange(newItems);
    onDirtyStateChange(true);
    if (editingIndex === index) {
      setEditingIndex(null);
    }
  };

  const handleItemClick = (index: number) => {
    setEditingIndex(index);
  };

  const handleItemChange = (index: number, value: string) => {
    const newItems = [...items];
    newItems[index] = value;
    onChange(newItems);
    onDirtyStateChange(true);
  };

  const handleItemBlur = () => {
    setEditingIndex(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, _index: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setEditingIndex(null);
    } else if (e.key === 'Escape') {
      setEditingIndex(null);
    }
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.currentTarget.innerHTML);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const newItems = [...items];
    const [draggedItem] = newItems.splice(draggedIndex, 1);
    newItems.splice(dropIndex, 0, draggedItem);

    onChange(newItems);
    onDirtyStateChange(true);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Keyboard fallback: move up/down
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...items];
    [newItems[index - 1], newItems[index]] = [newItems[index], newItems[index - 1]];
    onChange(newItems);
    onDirtyStateChange(true);
  };

  const handleMoveDown = (index: number) => {
    if (index === items.length - 1) return;
    const newItems = [...items];
    [newItems[index], newItems[index + 1]] = [newItems[index + 1], newItems[index]];
    onChange(newItems);
    onDirtyStateChange(true);
  };

  const handleTimeChange = (index: number, value: string) => {
    const newLocalTimes = [...localTimes];
    newLocalTimes[index] = value;
    setLocalTimes(newLocalTimes);
    if (parsePerformanceTime(value) > 0) {
      onTimesChange?.(newLocalTimes);
    }
  };

  const handleTimeBlur = (index: number) => {
    const value = localTimes[index];
    if (parsePerformanceTime(value) === 0 && value !== '') {
      const newLocalTimes = [...localTimes];
      newLocalTimes[index] = times?.[index] ?? '8m';
      setLocalTimes(newLocalTimes);
    }
  };

  const totalRuntime = times !== undefined
    ? formatTotalRuntime(localTimes.reduce((sum, t) => sum + parsePerformanceTime(t), 0))
    : null;

  return (
    <div className="editable-list">
      {items.length === 0 ? (
        <div
          onClick={handleAddItem}
          data-testid="add-item-button"
          style={{
            padding: '12px',
            border: '2px dashed #dee2e6',
            borderRadius: '4px',
            textAlign: 'center',
            cursor: 'pointer',
            color: '#6c757d',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#0d6efd';
            e.currentTarget.style.color = '#0d6efd';
            e.currentTarget.style.backgroundColor = '#f8f9fa';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#dee2e6';
            e.currentTarget.style.color = '#6c757d';
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          + Add item
        </div>
      ) : (
        <>
          <div className="mb-2">
            {items.map((item, index) => (
              <div
                key={index}
                draggable={items.length > 1 && editingIndex !== index}
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '8px',
                  padding: '8px',
                  borderRadius: '4px',
                  cursor: editingIndex === index ? 'text' : 'grab',
                  backgroundColor: 
                    dragOverIndex === index && draggedIndex !== index
                      ? '#e7f3ff'
                      : hoveredIndex === index 
                      ? '#f8f9fa' 
                      : 'transparent',
                  border: dragOverIndex === index && draggedIndex !== index ? '2px dashed #0d6efd' : '2px solid transparent',
                  opacity: draggedIndex === index ? 0.5 : 1,
                  transition: 'all 0.2s'
                }}
              >
                {items.length > 1 && editingIndex !== index && (
                  <div
                    style={{
                      color: '#6c757d',
                      cursor: 'grab',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '4px'
                    }}
                    title="Drag to reorder"
                  >
                    <FaGripVertical />
                  </div>
                )}
                {editingIndex === index ? (
                  <Form.Control
                    ref={inputRef}
                    type="text"
                    value={item}
                    onChange={(e) => handleItemChange(index, e.target.value)}
                    onBlur={handleItemBlur}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    style={{ flex: 1 }}
                  />
                ) : (
                  <div
                    onClick={() => handleItemClick(index)}
                    style={{
                      flex: 1,
                      padding: '6px 12px',
                      minHeight: '38px',
                      display: 'flex',
                      alignItems: 'center',
                      color: item ? '#212529' : '#6c757d'
                    }}
                  >
                    {item || 'Click to edit'}
                  </div>
                )}
                {times !== undefined && editingIndex !== index && (
                  <Form.Control
                    data-testid={`time-input-${index}`}
                    type="text"
                    value={localTimes[index] ?? '8m'}
                    onChange={(e) => handleTimeChange(index, e.target.value)}
                    onBlur={() => handleTimeBlur(index)}
                    style={{ width: '64px', flexShrink: 0 }}
                    aria-label={`Performance time for ${item || 'performer'}`}
                  />
                )}
                {editingIndex !== index && (
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    {/* Keyboard fallback: Move up/down buttons */}
                    {items.length > 1 && (
                      <>
                        <Button
                          variant="link"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveUp(index);
                          }}
                          disabled={index === 0}
                          style={{
                            color: index === 0 ? '#dee2e6' : '#6c757d',
                            padding: '4px 8px',
                            textDecoration: 'none'
                          }}
                          title="Move up"
                          data-testid={`move-up-button-${index}`}
                        >
                          <FaArrowUp />
                        </Button>
                        <Button
                          variant="link"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveDown(index);
                          }}
                          disabled={index === items.length - 1}
                          style={{
                            color: index === items.length - 1 ? '#dee2e6' : '#6c757d',
                            padding: '4px 8px',
                            textDecoration: 'none'
                          }}
                          title="Move down"
                          data-testid={`move-down-button-${index}`}
                        >
                          <FaArrowDown />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="link"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteItem(index);
                      }}
                      style={{
                        color: '#dc3545',
                        padding: '4px 8px',
                        textDecoration: 'none'
                      }}
                      data-testid={`delete-item-button-${index}`}
                    >
                      <FaTrash />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div
            onClick={handleAddItem}
            data-testid="add-item-button"
            style={{
              padding: '8px',
              border: '1px solid #dee2e6',
              borderRadius: '4px',
              textAlign: 'center',
              cursor: 'pointer',
              color: '#6c757d',
              fontSize: '14px',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#0d6efd';
              e.currentTarget.style.color = '#0d6efd';
              e.currentTarget.style.backgroundColor = '#f8f9fa';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#dee2e6';
              e.currentTarget.style.color = '#6c757d';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            + Add item
          </div>
        </>
      )}
      {times !== undefined && (
        <div
          data-testid="total-runtime"
          style={{ marginTop: '8px', fontSize: '13px', color: '#6c757d', textAlign: 'right' }}
        >
          Total: {totalRuntime}
        </div>
      )}
    </div>
  );
}

