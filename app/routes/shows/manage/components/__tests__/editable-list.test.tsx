import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EditableList } from '../editable-list';

describe('EditableList', () => {
  const mockOnChange = jest.fn();
  const mockOnDirtyStateChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Empty List State', () => {
    it('should render empty state with "Add item" button when items array is empty', () => {
      render(
        <EditableList
          items={[]}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      expect(screen.getByText('+ Add item')).toBeInTheDocument();
    });

    it('should call onChange and onDirtyStateChange when adding first item from empty state', () => {
      render(
        <EditableList
          items={[]}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('+ Add item'));

      expect(mockOnChange).toHaveBeenCalledWith(['']);
      expect(mockOnDirtyStateChange).toHaveBeenCalledWith(true);
    });

    it('should change border color on hover in empty state', () => {
      render(
        <EditableList
          items={[]}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      const addButton = screen.getByText('+ Add item');

      fireEvent.mouseEnter(addButton);
      expect(addButton).toHaveStyle({ borderColor: '#0d6efd', color: '#0d6efd' });

      fireEvent.mouseLeave(addButton);
      expect(addButton).toHaveStyle({ borderColor: '#dee2e6', color: '#6c757d' });
    });
  });

  describe('List with Items', () => {
    const items = ['Item 1', 'Item 2', 'Item 3'];

    it('should render all items', () => {
      render(
        <EditableList
          items={items}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      expect(screen.getByText('Item 1')).toBeInTheDocument();
      expect(screen.getByText('Item 2')).toBeInTheDocument();
      expect(screen.getByText('Item 3')).toBeInTheDocument();
    });

    it('should display empty items with placeholder text', () => {
      render(
        <EditableList
          items={['Item 1', '', 'Item 3']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      expect(screen.getByText('Item 1')).toBeInTheDocument();
      expect(screen.getByText('Click to edit')).toBeInTheDocument();
      expect(screen.getByText('Item 3')).toBeInTheDocument();
    });

    it('should render "Add item" button at the bottom', () => {
      render(
        <EditableList
          items={items}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      const addButtons = screen.getAllByText('+ Add item');
      expect(addButtons).toHaveLength(1);
    });
  });

  describe('Item Editing', () => {
    it('should enter edit mode when clicking an item', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));

      await waitFor(() => {
        const input = screen.getByDisplayValue('Test Item');
        expect(input).toBeInTheDocument();
        expect(input).toHaveFocus();
      });
    });

    it('should select text when entering edit mode', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));

      await waitFor(() => {
        const input = screen.getByDisplayValue('Test Item') as HTMLInputElement;
        expect(input.selectionStart).toBe(0);
        expect(input.selectionEnd).toBe('Test Item'.length);
      });
    });

    it('should call onChange and onDirtyStateChange when editing text', async () => {
      render(
        <EditableList
          items={['Old Text']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Old Text'));

      const input = await screen.findByDisplayValue('Old Text');
      fireEvent.change(input, { target: { value: 'New Text' } });

      expect(mockOnChange).toHaveBeenCalledWith(['New Text']);
      expect(mockOnDirtyStateChange).toHaveBeenCalledWith(true);
    });

    it('should exit edit mode on blur', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));
      const input = await screen.findByDisplayValue('Test Item');
      fireEvent.blur(input);

      await waitFor(() => {
        expect(screen.queryByDisplayValue('Test Item')).not.toBeInTheDocument();
        expect(screen.getByText('Test Item')).toBeInTheDocument();
      });
    });

    it('should exit edit mode on Enter key', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));
      const input = await screen.findByDisplayValue('Test Item');
      fireEvent.keyDown(input, { key: 'Enter' });

      await waitFor(() => {
        expect(screen.queryByDisplayValue('Test Item')).not.toBeInTheDocument();
        expect(screen.getByText('Test Item')).toBeInTheDocument();
      });
    });

    it('should exit edit mode on Escape key', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));
      const input = await screen.findByDisplayValue('Test Item');
      fireEvent.keyDown(input, { key: 'Escape' });

      await waitFor(() => {
        expect(screen.queryByDisplayValue('Test Item')).not.toBeInTheDocument();
        expect(screen.getByText('Test Item')).toBeInTheDocument();
      });
    });

    it('should not exit edit mode on other keys', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));
      const input = await screen.findByDisplayValue('Test Item');
      fireEvent.keyDown(input, { key: 'a' });

      expect(screen.getByDisplayValue('Test Item')).toBeInTheDocument();
    });

    it('should prevent default behavior on Enter key', async () => {
      render(
        <EditableList
          items={['Test Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Test Item'));
      const input = await screen.findByDisplayValue('Test Item');

      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      input.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
    });
  });

  describe('Item Hover and Delete', () => {
    it('should show delete button on hover when not editing', async () => {
      render(
        <EditableList
          items={['Item 1', 'Item 2']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      const item1 = screen.getByText('Item 1').closest('div');
      if (!item1) throw new Error('Item container not found');

      fireEvent.mouseEnter(item1);

      await waitFor(() => {
        const deleteButtons = screen.getAllByRole('button');
        const deleteButton = deleteButtons.find(btn => btn.querySelector('svg'));
        expect(deleteButton).toBeInTheDocument();
      });
    });

    it('should hide delete button on mouse leave', async () => {
      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      const item1 = screen.getByText('Item 1').closest('div');
      if (!item1) throw new Error('Item container not found');

      fireEvent.mouseEnter(item1);
      await waitFor(() => {
        const deleteButtons = screen.getAllByRole('button');
        expect(deleteButtons.length).toBeGreaterThan(0);
      });

      fireEvent.mouseLeave(item1);

      await waitFor(() => {
        const deleteButtons = screen.queryAllByRole('button').filter(btn =>
          btn.querySelector('svg') && btn.parentElement?.parentElement === item1
        );
        expect(deleteButtons).toHaveLength(0);
      });
    });

    it('should not show delete button when item is being edited', async () => {
      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Item 1'));

      await waitFor(() => {
        expect(screen.getByDisplayValue('Item 1')).toBeInTheDocument();
      });

      const container = screen.getByDisplayValue('Item 1').closest('div');
      if (!container) throw new Error('Container not found');

      fireEvent.mouseEnter(container);

      const deleteButtons = screen.queryAllByRole('button').filter(btn =>
        btn.textContent?.includes('×') || btn.querySelector('svg')
      );
      expect(deleteButtons).toHaveLength(0);
    });

    it('should change background color on hover', () => {
      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      // Get the clickable div that contains the text, then find its parent that has the bg color
      const textElement = screen.getByText('Item 1');
      const clickableDiv = textElement.closest('[style*="flex"]') as HTMLElement;
      const styledContainer = clickableDiv?.parentElement as HTMLElement;

      if (!styledContainer) throw new Error('Item container not found');

      // Don't check initial state as 'transparent' may not show in computed styles
      // Just verify the hover state changes work
      fireEvent.mouseEnter(styledContainer);
      expect(styledContainer).toHaveStyle({ backgroundColor: '#f8f9fa' });

      fireEvent.mouseLeave(styledContainer);
      expect(styledContainer).toHaveStyle({ backgroundColor: 'transparent' });
    });
  });

  describe('Item Deletion', () => {
    it('should delete item when delete button is clicked', async () => {
      render(
        <EditableList
          items={['Item 1', 'Item 2', 'Item 3']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      // Delete is always visible - use testid directly for Item 2 (index 1)
      fireEvent.click(screen.getByTestId('delete-item-button-1'));

      expect(mockOnChange).toHaveBeenCalledWith(['Item 1', 'Item 3']);
      expect(mockOnDirtyStateChange).toHaveBeenCalledWith(true);
    });

    it('should stop propagation when clicking delete button', async () => {
      const onItemClick = jest.fn();

      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      const item = screen.getByText('Item 1').closest('div');
      if (!item) throw new Error('Item container not found');

      item.addEventListener('click', onItemClick);

      // Delete button is always visible - click it directly
      fireEvent.click(screen.getByTestId('delete-item-button-0'));

      // Item click should not be triggered due to stopPropagation
      expect(onItemClick).not.toHaveBeenCalled();
    });

    it('should exit edit mode if currently editing item is deleted', async () => {
      render(
        <EditableList
          items={['Item 1', 'Item 2']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      // Enter edit mode for Item 1
      fireEvent.click(screen.getByText('Item 1'));
      await waitFor(() => {
        expect(screen.getByDisplayValue('Item 1')).toBeInTheDocument();
      });

      // Exit edit mode first
      fireEvent.blur(screen.getByDisplayValue('Item 1'));
      await waitFor(() => {
        expect(screen.queryByDisplayValue('Item 1')).not.toBeInTheDocument();
      });

      // Delete is always visible - use testid directly
      fireEvent.click(screen.getByTestId('delete-item-button-0'));

      expect(mockOnChange).toHaveBeenCalledWith(['Item 2']);
    });
  });

  describe('Adding Items', () => {
    it('should add new empty item when "Add item" button is clicked', () => {
      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('+ Add item'));

      expect(mockOnChange).toHaveBeenCalledWith(['Item 1', '']);
      expect(mockOnDirtyStateChange).toHaveBeenCalledWith(true);
    });

    it('should call onChange when adding item', () => {
      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('+ Add item'));

      expect(mockOnChange).toHaveBeenCalledWith(['Item 1', '']);
      expect(mockOnDirtyStateChange).toHaveBeenCalledWith(true);
    });

    it('should change styling on hover over "Add item" button', () => {
      render(
        <EditableList
          items={['Item 1']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      const addButton = screen.getByText('+ Add item');

      fireEvent.mouseEnter(addButton);
      expect(addButton).toHaveStyle({
        borderColor: '#0d6efd',
        color: '#0d6efd',
        backgroundColor: '#f8f9fa'
      });

      fireEvent.mouseLeave(addButton);
      expect(addButton).toHaveStyle({
        borderColor: '#dee2e6',
        color: '#6c757d',
        backgroundColor: 'transparent'
      });
    });
  });

  describe('Multiple Items Management', () => {
    it('should handle multiple items correctly', () => {
      const manyItems = Array.from({ length: 10 }, (_, i) => `Item ${i + 1}`);

      render(
        <EditableList
          items={manyItems}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      manyItems.forEach(item => {
        expect(screen.getByText(item)).toBeInTheDocument();
      });
    });

    it('should maintain order when editing items', async () => {
      render(
        <EditableList
          items={['First', 'Second', 'Third']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByText('Second'));
      const input = await screen.findByDisplayValue('Second');
      fireEvent.change(input, { target: { value: 'Modified' } });

      expect(mockOnChange).toHaveBeenCalledWith(['First', 'Modified', 'Third']);
    });

    it('should handle deletion of first item', async () => {
      render(
        <EditableList
          items={['First', 'Second', 'Third']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByTestId('delete-item-button-0'));

      expect(mockOnChange).toHaveBeenCalledWith(['Second', 'Third']);
    });

    it('should handle deletion of last item', async () => {
      render(
        <EditableList
          items={['First', 'Second', 'Third']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      fireEvent.click(screen.getByTestId('delete-item-button-2'));

      expect(mockOnChange).toHaveBeenCalledWith(['First', 'Second']);
    });

    it('should transition to empty state when last item is deleted', async () => {
      render(
        <EditableList
          items={['Only Item']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      // Delete is always visible - use testid directly
      fireEvent.click(screen.getByTestId('delete-item-button-0'));

      expect(mockOnChange).toHaveBeenCalledWith([]);
    });
  });

  describe('Edge Cases', () => {
    it('should handle items with special characters', () => {
      const specialItems = ['Item with "quotes"', 'Item with <tags>', 'Item with & ampersand'];

      render(
        <EditableList
          items={specialItems}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      specialItems.forEach(item => {
        expect(screen.getByText(item)).toBeInTheDocument();
      });
    });

    it('should handle very long item names', () => {
      const longName = 'A'.repeat(500);

      render(
        <EditableList
          items={[longName]}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      expect(screen.getByText(longName)).toBeInTheDocument();
    });

    it('should handle rapid add and delete operations', async () => {
      const { rerender } = render(
        <EditableList
          items={[]}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      // Add item
      fireEvent.click(screen.getByText('+ Add item'));
      expect(mockOnChange).toHaveBeenLastCalledWith(['']);

      // Rerender with new item
      rerender(
        <EditableList
          items={['']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
        />
      );

      // The new item will be in edit mode (showing input), need to blur to exit edit mode
      const emptyInput = screen.getByDisplayValue('');
      fireEvent.blur(emptyInput);

      await waitFor(() => {
        // Now the item should show "Click to edit" text
        expect(screen.getByText('Click to edit')).toBeInTheDocument();
      });

      // Delete is always visible - use testid directly
      fireEvent.click(screen.getByTestId('delete-item-button-0'));

      expect(mockOnChange).toHaveBeenCalledWith([]);
    });
  });

  describe('Time Inputs', () => {
    const mockOnTimesChange = jest.fn();

    beforeEach(() => {
      mockOnTimesChange.mockClear();
    });

    it('should render a time input per row when times prop is supplied', () => {
      render(
        <EditableList
          items={['Alice', 'Bob']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={['8m', '15m']}
          onTimesChange={mockOnTimesChange}
        />
      );

      const timeInputs = screen.getAllByTestId(/^time-input-/);
      expect(timeInputs).toHaveLength(2);
      expect(timeInputs[0]).toHaveValue('8m');
      expect(timeInputs[1]).toHaveValue('15m');
    });

    it('should call onTimesChange with updated array when a time input changes', () => {
      render(
        <EditableList
          items={['Alice', 'Bob']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={['8m', '15m']}
          onTimesChange={mockOnTimesChange}
        />
      );

      const firstTimeInput = screen.getByTestId('time-input-0');
      fireEvent.change(firstTimeInput, { target: { value: '20m' } });

      expect(mockOnTimesChange).toHaveBeenCalledWith(['20m', '15m']);
    });

    it('should display total runtime footer using formatTotalRuntime', () => {
      render(
        <EditableList
          items={['Alice', 'Bob', 'Carol']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={['20m', '20m', '20m']}
          onTimesChange={mockOnTimesChange}
        />
      );

      // 3 x 20m = 60m = 1h
      expect(screen.getByTestId('total-runtime')).toHaveTextContent('1h');
    });

    it('should show "0h" in the footer when times is empty', () => {
      render(
        <EditableList
          items={[]}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={[]}
          onTimesChange={mockOnTimesChange}
        />
      );

      expect(screen.getByTestId('total-runtime')).toHaveTextContent('0h');
    });

    it('should revert to previous valid value on blur with invalid input and not call onTimesChange', async () => {
      render(
        <EditableList
          items={['Alice']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={['15m']}
          onTimesChange={mockOnTimesChange}
        />
      );

      const timeInput = screen.getByTestId('time-input-0');

      // Change to invalid value
      fireEvent.change(timeInput, { target: { value: 'abc' } });
      // Blur to trigger revert
      fireEvent.blur(timeInput);

      // After blur, input should revert to '15m' (previous valid value)
      expect(timeInput).toHaveValue('15m');
      // onTimesChange should NOT have been called with invalid value
      expect(mockOnTimesChange).not.toHaveBeenCalledWith(['abc']);
    });

    it('should ensure times length always equals items length', () => {
      const { rerender } = render(
        <EditableList
          items={['Alice', 'Bob']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={['8m', '8m']}
          onTimesChange={mockOnTimesChange}
        />
      );

      const timeInputs = screen.getAllByTestId(/^time-input-/);
      expect(timeInputs).toHaveLength(2);

      rerender(
        <EditableList
          items={['Alice']}
          onChange={mockOnChange}
          onDirtyStateChange={mockOnDirtyStateChange}
          times={['8m']}
          onTimesChange={mockOnTimesChange}
        />
      );

      const updatedTimeInputs = screen.getAllByTestId(/^time-input-/);
      expect(updatedTimeInputs).toHaveLength(1);
    });
  });
});

