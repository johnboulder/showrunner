import React, { useState, useEffect, useRef } from 'react';
import { Form, Button } from 'react-bootstrap';
import { FaTrash } from 'react-icons/fa';

interface EditableListProps {
  items: string[];
  onChange: (items: string[]) => void;
  onDirtyStateChange: (isDirty: boolean) => void;
}

export function EditableList({ items, onChange, onDirtyStateChange }: EditableListProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setEditingIndex(null);
    } else if (e.key === 'Escape') {
      setEditingIndex(null);
    }
  };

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
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '8px',
                  padding: '8px',
                  borderRadius: '4px',
                  cursor: editingIndex === index ? 'text' : 'pointer',
                  backgroundColor: hoveredIndex === index ? '#f8f9fa' : 'transparent',
                  transition: 'background-color 0.2s'
                }}
              >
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
                {hoveredIndex === index && editingIndex !== index && (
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
    </div>
  );
}

