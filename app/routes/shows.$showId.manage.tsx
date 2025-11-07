import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import { 
  Container, 
  Row, 
  Col, 
  Card, 
  Button, 
  Modal, 
  Form, 
  Alert, 
  Spinner, 
  Breadcrumb,
  Badge,
  Nav,
  Tab,
  ListGroup,
  Tabs,
  InputGroup,
  ButtonGroup,
  OverlayTrigger,
  Tooltip
} from 'react-bootstrap';
import { 
  BsTrash, 
  BsPencilSquare, 
  BsEnvelope, 
  BsPlus,
  BsCalendar,
  BsClock,
  BsGear
} from 'react-icons/bs';
import type { Route } from './+types/shows.$showId.manage';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { 
  showsService, 
  type Show, 
  type ShowInstance, 
  type CreateShowInstanceData,
  type Venue,
  type Performer,
  type PerformerAssignment,
  type CreatePerformerAssignmentData,
  type CreatePerformerData
} from '../services/showsService';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Manage Show - Showrunner' }, { name: 'description', content: 'Manage show instances and performers' }];
}

interface PerformerFormData {
  name: string;
  email: string;
  phone: string;
  bio: string;
  set_duration_minutes: number;
  role: 'comedian' | 'host' | 'feature' | 'headliner' | 'guest';
}

interface PerformerListProps {
  performers: PerformerAssignment[];
  onReorder: (reorderedPerformers: PerformerAssignment[]) => void;
  onInvite: (performerId: string) => void;
  onEdit: (performer: PerformerAssignment) => void;
  onDelete: (performerId: string) => void;
  getStatusBadgeVariant: (status: 'invited' | 'confirmed' | 'declined' | 'no_show') => string;
  inlineEditingPerformerId: string | null;
  setInlineEditingPerformerId: (id: string | null) => void;
  onInlineUpdate: (performerId: string, newName: string, newDuration: number) => void;
}

function PerformerList({ 
  performers, 
  onReorder, 
  onInvite, 
  onEdit, 
  onDelete, 
  getStatusBadgeVariant,
  inlineEditingPerformerId,
  setInlineEditingPerformerId,
  onInlineUpdate
}: PerformerListProps) {
  const [draggedPerformer, setDraggedPerformer] = useState<PerformerAssignment | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, performer: PerformerAssignment) => {
    setDraggedPerformer(performer);
    e.dataTransfer.effectAllowed = 'move';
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
    
    if (!draggedPerformer) return;

    const draggedIndex = performers.findIndex(p => p.id === draggedPerformer.id);
    if (draggedIndex === -1 || draggedIndex === dropIndex) {
      setDraggedPerformer(null);
      setDragOverIndex(null);
      return;
    }

    const reorderedPerformers = [...performers];
    const [draggedItem] = reorderedPerformers.splice(draggedIndex, 1);
    reorderedPerformers.splice(dropIndex, 0, draggedItem);

    // Update performance_order for all performers
    const updatedPerformers = reorderedPerformers.map((performer, index) => ({
      ...performer,
      performance_order: index + 1
    }));

    onReorder(updatedPerformers);
    setDraggedPerformer(null);
    setDragOverIndex(null);
  };

  return (
    <ListGroup variant="flush">
      {performers.map((performer, index) => (
        <ListGroup.Item 
          key={performer.id} 
          className={`d-flex justify-content-between align-items-center px-0 ${
            dragOverIndex === index ? 'border-primary bg-light' : ''
          }`}
          draggable
          onDragStart={(e) => handleDragStart(e, performer)}
          onDragOver={(e) => handleDragOver(e, index)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, index)}
          style={{ 
            opacity: draggedPerformer?.id === performer.id ? 0.5 : 1,
            cursor: 'move' 
          }}
        >
          <div className="d-flex align-items-center flex-grow-1">
            <span className="me-2" style={{ cursor: 'grab' }}>☰</span>
            {inlineEditingPerformerId === performer.id ? (
              <Form 
                className="d-flex align-items-center gap-2 flex-grow-1"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const formData = new FormData(e.target as HTMLFormElement);
                  const newName = formData.get('performerName') as string;
                  const newDuration = formData.get('performerDuration') as string;
                  
                  if (newName && newDuration) {
                    await onInlineUpdate(performer.id, newName, parseInt(newDuration));
                  }
                }}
              >
                <div className="flex-grow-1">
                  <Form.Control
                    type="text"
                    name="performerName"
                    size="sm"
                    defaultValue={performer.performer_name}
                    placeholder="Performer name"
                    className="mb-1"
                    required
                  />
                  <Form.Control
                    type="number"
                    name="performerDuration"
                    size="sm"
                    defaultValue={performer.set_duration_minutes}
                    placeholder="Duration"
                    min="1"
                    max="60"
                    style={{ width: '80px' }}
                    required
                  />
                </div>
                <div className="d-flex gap-1">
                  <Button type="submit" variant="success" size="sm">
                    ✓
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline-secondary" 
                    size="sm"
                    onClick={() => setInlineEditingPerformerId(null)}
                  >
                    ×
                  </Button>
                </div>
              </Form>
            ) : (
              <div className="flex-grow-1">
                <strong>{performer.performer_name}</strong>
                <div className="small text-muted">
                  {performer.set_duration_minutes}min • {performer.role}
                </div>
              </div>
            )}
          </div>
          
          <div className="d-flex align-items-center gap-2">
            <Badge bg={getStatusBadgeVariant(performer.status)}>
              {performer.status}
            </Badge>
            
            <ButtonGroup size="sm">
              <OverlayTrigger placement="top" overlay={<Tooltip>Send Invite</Tooltip>}>
                <Button 
                  variant="outline-success"
                  onClick={() => onInvite(performer.id)}
                  disabled={performer.status === 'invited'}
                >
                  <BsEnvelope />
                </Button>
              </OverlayTrigger>
              
              <OverlayTrigger placement="top" overlay={<Tooltip>Edit Performer</Tooltip>}>
                <Button 
                  variant="outline-primary"
                  onClick={() => setInlineEditingPerformerId(performer.id)}
                >
                  <BsPencilSquare />
                </Button>
              </OverlayTrigger>
              
              <OverlayTrigger placement="top" overlay={<Tooltip>Remove Performer</Tooltip>}>
                <Button 
                  variant="outline-danger"
                  onClick={() => onDelete(performer.id)}
                >
                  <BsTrash />
                </Button>
              </OverlayTrigger>
            </ButtonGroup>
          </div>
        </ListGroup.Item>
      ))}
    </ListGroup>
  );
}

function ManageShow() {
  const { showId } = useParams<{ showId: string }>();
  const navigate = useNavigate();
  
  // Core state
  const [show, setShow] = useState<Show | null>(null);
  const [instances, setInstances] = useState<ShowInstance[]>([]);
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  
  // Modals and UI state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingInstance, setEditingInstance] = useState<ShowInstance | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSettingsExpanded, setIsSettingsExpanded] = useState(window.innerWidth > 1200);
  
  // Form data
  const [instanceFormData, setInstanceFormData] = useState<Partial<CreateShowInstanceData>>({
    show_date: '',
    notes: ''
  });

  const [performerFormData, setPerformerFormData] = useState<PerformerFormData>({
    name: '',
    email: '',
    phone: '',
    bio: '',
    set_duration_minutes: 5,
    role: 'comedian'
  });

  const [showSettings, setShowSettings] = useState({
    venue_address: '',
    default_invite_message: 'You\'re invited to perform at our upcoming show!',
    default_set_duration_minutes: 5
  });

  const [originalSettings, setOriginalSettings] = useState({
    venue_address: '',
    default_invite_message: 'You\'re invited to perform at our upcoming show!',
    default_set_duration_minutes: 5
  });

  // Check if there are pending changes
  const hasPendingChanges = JSON.stringify(showSettings) !== JSON.stringify(originalSettings);

  // New state for delete confirmation and in-place editing
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [instanceToDelete, setInstanceToDelete] = useState<ShowInstance | null>(null);
  const [editingInstances, setEditingInstances] = useState<Set<string>>(new Set());
  const [addingPerformerToInstance, setAddingPerformerToInstance] = useState<string | null>(null);
  const [inlineEditingPerformerId, setInlineEditingPerformerId] = useState<string | null>(null);

  useEffect(() => {
    if (showId) {
      loadData();
    }
  }, [showId]);

  const loadData = async () => {
    if (!showId) return;
    
    try {
      setIsLoading(true);
      
      // Load show details, instances, and performers in parallel
      const [showResult, instancesResult, performersResult] = await Promise.all([
        showsService.getShowsWithFilters(), 
        showsService.getShowInstancesEnhanced(showId),
        showsService.getPerformers()
      ]);

      if (showResult.error) {
        setError(showResult.error.message);
      } else {
        const currentShow = showResult.data?.find((s: Show) => s.id === showId);
        if (!currentShow) {
          setError('Show not found');
          return;
        }
        setShow(currentShow);
        const settingsData = {
          venue_address: currentShow.venue_address || '',
          default_invite_message: currentShow.default_invite_message || 'You\'re invited to perform at our upcoming show!',
          default_set_duration_minutes: currentShow.default_set_duration_minutes || 5
        };
        setShowSettings(settingsData);
        setOriginalSettings(settingsData);
      }

      if (instancesResult.error) {
        setError(instancesResult.error.message);
      } else {
        setInstances(instancesResult.data || []);
      }

      if (performersResult.error) {
        console.warn('Failed to load performers:', performersResult.error);
      } else {
        setPerformers(performersResult.data || []);
      }

    } catch (err) {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  };

  const getCurrentDateTime = () => {
    const now = new Date();
    return now.toISOString();
  };

  const getFilteredInstances = () => {
    const now = getCurrentDateTime();
    return instances
      .filter(instance => {
        if (activeTab === 'upcoming') {
          return new Date(instance.show_date) >= new Date(now);
        } else {
          return new Date(instance.show_date) < new Date(now);
        }
      })
      .sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime());
  };

  const calculateShowTiming = (performers: PerformerAssignment[], startTime: string) => {
    const totalMinutes = performers.reduce((sum, performer) => sum + performer.set_duration_minutes, 0);
    const startDate = new Date(startTime);
    const endDate = new Date(startDate.getTime() + totalMinutes * 60000);
    
    return {
      totalMinutes,
      estimatedEndTime: endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  };

  const formatDateTime = (dateTimeString: string) => {
    const date = new Date(dateTimeString);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dateValue: date.toISOString().split('T')[0],
      timeValue: date.toTimeString().split(' ')[0].substring(0, 5)
    };
  };

  const handleCreateInstance = async (showDate: string) => {
    if (!showDate || !showId) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const instanceData: CreateShowInstanceData = {
        show_id: showId,
        show_date: showDate
      };

      const { data, error } = await showsService.createShowInstance(instanceData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance created successfully!');
        setInstances([...instances, data!].sort((a, b) => 
          new Date(a.show_date).getTime() - new Date(b.show_date).getTime()
        ));
      }
    } catch (err) {
      setError('Failed to create show instance');
    } finally {
      setIsCreating(false);
    }
  };

  const handleQuickCreateInstance = () => {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    nextWeek.setHours(19, 0, 0, 0); // Default to 7 PM
    handleCreateInstance(nextWeek.toISOString());
  };

  const handleEditInstance = (instance: ShowInstance) => {
    setEditingInstance(instance);
    const { dateValue, timeValue } = formatDateTime(instance.show_date);
    setInstanceFormData({
      show_date: `${dateValue}T${timeValue}`,
      notes: instance.notes
    });
    setShowEditModal(true);
  };

  const handleInlineUpdateDateTime = async (instanceId: string, newDateTime: string) => {
    try {
      setIsCreating(true);
      setError(null);
      
      const { data, error } = await showsService.updateShowInstance(instanceId, { 
        show_date: newDateTime 
      });

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show date/time updated successfully!');
        
        // Update local state
        setInstances(prevInstances => 
          prevInstances.map(inst => 
            inst.id === instanceId 
              ? { ...inst, show_date: newDateTime }
              : inst
          ).sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime())
        );
        
        // Exit editing mode
        setEditingInstances(prev => {
          const newSet = new Set(prev);
          newSet.delete(instanceId);
          return newSet;
        });
      }
    } catch (err) {
      setError('Failed to update show date/time');
    } finally {
      setIsCreating(false);
    }
  };

  const handleInlineUpdatePerformer = async (performerId: string, newName: string, newDuration: number) => {
    try {
      setIsCreating(true);
      setError(null);
      
      // For now, only update the duration in the assignment
      // Name updates would require updating the main performer record
      const { error } = await showsService.updatePerformerAssignment(performerId, {
        set_duration_minutes: newDuration
      });

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Performer duration updated successfully!');
        setInlineEditingPerformerId(null);
        // Refresh instances to get updated performer data
        loadData();
      }
    } catch (err) {
      setError('Failed to update performer');
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstance) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const { data, error } = await showsService.updateShowInstance(editingInstance.id, instanceFormData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance updated successfully!');
        
        // Real-time update with automatic chronological reordering
        const updatedInstances = instances.map(inst => 
          inst.id === editingInstance.id 
            ? { ...inst, ...instanceFormData, show_date: instanceFormData.show_date || inst.show_date }
            : inst
        ).sort((a, b) => 
          new Date(a.show_date).getTime() - new Date(b.show_date).getTime()
        );
        
        setInstances(updatedInstances);
        setShowEditModal(false);
        setEditingInstance(null);
        resetInstanceForm();

        // If the date change moves the instance between tabs, show a message
        const updatedInstance = updatedInstances.find(inst => inst.id === editingInstance.id);
        if (updatedInstance) {
          const now = getCurrentDateTime();
          const isNowUpcoming = new Date(updatedInstance.show_date) >= new Date(now);
          const wasInCurrentTab = activeTab === 'upcoming' ? 
            new Date(editingInstance.show_date) >= new Date(now) :
            new Date(editingInstance.show_date) < new Date(now);
          
          if ((activeTab === 'upcoming' && !isNowUpcoming) || (activeTab === 'past' && isNowUpcoming)) {
            setSuccess(`Show instance updated and moved to ${isNowUpcoming ? 'Upcoming' : 'Past'} tab!`);
          }
        }
      }
    } catch (err) {
      setError('Failed to update show instance');
    } finally {
      setIsCreating(false);
    }
  };

  const handleInlineAddPerformer = async (instanceId: string, name: string, duration: number) => {
    try {
      setIsCreating(true);
      setError(null);

      // Find the instance
      const instance = instances.find(inst => inst.id === instanceId);
      if (!instance) {
        setError('Show instance not found');
        return;
      }

      // Create performer and assignment in one transaction-like operation
      // First create the performer
      const performerData = {
        name: name,
        preferred_contact_method: 'email' as const,
        status: 'active' as const
      };

      const { data: performer, error: performerError } = await showsService.createPerformer(performerData);
      
      if (performerError || !performer) {
        setError(performerError?.message || 'Failed to create performer');
        return;
      }

      // Then assign the performer to the show instance
      const assignmentData = {
        show_instance_id: instanceId,
        performer_id: performer.id,
        performer_name: name, // Store denormalized name
        set_duration_minutes: duration,
        role: 'comedian' as const,
        performance_order: (instance.performers?.length || 0) + 1
      };

      const { error: assignmentError } = await showsService.assignPerformer(assignmentData);

      if (assignmentError) {
        setError(assignmentError.message);
        // If assignment fails, we might want to clean up the performer
        // but for now, leave it as orphaned record
      } else {
        setSuccess('Performer added successfully!');
        setAddingPerformerToInstance(null);
        // Refresh instances to get updated performer data
        loadData();
      }
    } catch (err) {
      setError('Failed to add performer');
    } finally {
      setIsCreating(false);
    }
  };



  const handleSavePerformer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstance) return;

    try {
      setIsCreating(true);
      setError(null);

      if (editingPerformer) {
        // Update existing performer assignment
        const { error } = await showsService.updatePerformerAssignment(editingPerformer.id, {
          set_duration_minutes: performerFormData.set_duration_minutes,
          role: performerFormData.role
        });

        if (error) {
          setError(error.message);
        } else {
          setSuccess('Performer updated successfully!');
          // Refresh instances to get updated performer data
          loadData();
        }
      } else {
        // Create new performer and assignment
        const performerData: CreatePerformerData = {
          name: performerFormData.name,
          email: performerFormData.email,
          phone: performerFormData.phone,
          bio: performerFormData.bio
        };

        const { data: performer, error: performerError } = await showsService.createPerformer(performerData);
        
        if (performerError) {
          setError(performerError.message);
          return;
        }

        const assignmentData: CreatePerformerAssignmentData = {
          show_instance_id: selectedInstance.id,
          performer_id: performer!.id,
          set_duration_minutes: performerFormData.set_duration_minutes,
          role: performerFormData.role,
          performance_order: (selectedInstance.performers?.length || 0) + 1
        };

        const { error: assignmentError } = await showsService.assignPerformer(assignmentData);

        if (assignmentError) {
          setError(assignmentError.message);
        } else {
          setSuccess('Performer added successfully!');
          // Refresh instances to get updated performer data
          loadData();
        }
      }

      setShowPerformerModal(false);
      setEditingPerformer(null);
      setSelectedInstance(null);
      resetPerformerForm();
    } catch (err) {
      setError('Failed to save performer');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeletePerformer = async (performerId: string) => {
    if (!confirm('Are you sure you want to remove this performer from the show?')) return;

    try {
      const { error } = await showsService.removePerformerAssignment(performerId);
      
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Performer removed successfully!');
        // Refresh instances to get updated performer data
        loadData();
      }
    } catch (err) {
      setError('Failed to remove performer');
    }
  };

  const handleDeleteInstance = async (instanceId: string) => {
    try {
      const { error } = await showsService.deleteShowInstance(instanceId);
      
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance deleted successfully!');
        // Remove from local state
        setInstances(prevInstances => prevInstances.filter(instance => instance.id !== instanceId));
      }
    } catch (err) {
      setError('Failed to delete show instance');
    }
  };

  const handleInvitePerformer = async (performerId: string) => {
    try {
      const { error } = await showsService.invitePerformer(performerId);
      
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Invitation sent!');
        // Refresh instances to get updated status
        loadData();
      }
    } catch (err) {
      setError('Failed to send invitation');
    }
  };

  const handleInviteAllPerformers = async (instanceId: string) => {
    try {
      const { error } = await showsService.inviteAllPerformers(instanceId);
      
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Invitations sent to all performers!');
        // Refresh instances to get updated statuses
        loadData();
      }
    } catch (err) {
      setError('Failed to send invitations');
    }
  };

  const handleReorderPerformers = async (instanceId: string, performers: PerformerAssignment[]) => {
    const performerOrders = performers.map((performer, index) => ({
      id: performer.id,
      order: index + 1
    }));

    try {
      const { error } = await showsService.reorderPerformers(instanceId, performerOrders);
      
      if (error) {
        setError(error.message);
      } else {
        // Refresh instances to get updated order
        loadData();
      }
    } catch (err) {
      setError('Failed to reorder performers');
    }
  };

  const handleUpdateShowSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!show) return;

    try {
      const { error } = await showsService.updateShow(show.id, {
        venue_address: showSettings.venue_address,
        default_invite_message: showSettings.default_invite_message,
        default_set_duration_minutes: showSettings.default_set_duration_minutes
      } as any);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show settings updated!');
        // Update local show state
        const updatedShow = {
          ...show,
          venue_address: showSettings.venue_address,
          default_invite_message: showSettings.default_invite_message,
          default_set_duration_minutes: showSettings.default_set_duration_minutes
        };
        setShow(updatedShow);
        setOriginalSettings(showSettings); // Update original settings to match current
      }
    } catch (err) {
      setError('Failed to update show settings');
    }
  };

  const handleCancelSettings = () => {
    setShowSettings(originalSettings);
  };

  const resetInstanceForm = () => {
    setInstanceFormData({
      show_date: '',
      notes: ''
    });
  };

  const resetPerformerForm = () => {
    setPerformerFormData({
      name: '',
      email: '',
      phone: '',
      bio: '',
      set_duration_minutes: 5,
      role: 'comedian'
    });
  };

  const getStatusBadgeVariant = (status: 'invited' | 'confirmed' | 'declined' | 'no_show') => {
    switch (status) {
      case 'confirmed': return 'success';
      case 'invited': return 'warning';
      case 'declined': return 'danger';
      case 'no_show': return 'dark';
      default: return 'secondary';
    }
  };

  if (isLoading) {
    return (
      <ProtectedRoute>
        <Container className="mt-4 text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-2">Loading show...</p>
        </Container>
      </ProtectedRoute>
    );
  }

  if (!show) {
    return (
      <ProtectedRoute>
        <Container className="mt-4">
          <Alert variant="warning">
            Show not found. <Button variant="link" onClick={() => navigate('/shows')}>Back to Shows</Button>
          </Alert>
        </Container>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      {/* Delete Confirmation Modal */}
      <div 
        className={`modal fade ${showDeleteModal ? 'show' : ''}`} 
        style={{ display: showDeleteModal ? 'block' : 'none' }}
        tabIndex={-1}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                <BsTrash className="me-2 text-danger" />
                Confirm Delete
              </h5>
              <button 
                type="button" 
                className="btn-close" 
                onClick={() => {
                  setShowDeleteModal(false);
                  setInstanceToDelete(null);
                }}
              ></button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to delete this show instance?</p>
              {instanceToDelete && (
                <div className="alert alert-warning">
                  <strong>Date:</strong> {new Date(instanceToDelete.show_date).toLocaleString()}<br/>
                  <strong>Performers:</strong> {instanceToDelete.performers?.length || 0}
                </div>
              )}
              <p className="text-muted small">This action cannot be undone.</p>
            </div>
            <div className="modal-footer">
              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => {
                  setShowDeleteModal(false);
                  setInstanceToDelete(null);
                }}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn btn-danger"
                onClick={async () => {
                  if (instanceToDelete) {
                    try {
                      await handleDeleteInstance(instanceToDelete.id);
                      setShowDeleteModal(false);
                      setInstanceToDelete(null);
                    } catch (error) {
                      console.error('Error deleting instance:', error);
                    }
                  }
                }}
              >
                <BsTrash className="me-2" />
                Delete Instance
              </button>
            </div>
          </div>
        </div>
      </div>
      <Container fluid className="mt-4">
        <Row>
          {/* Main Content Column */}
          <Col xl={9} lg={8}>
            {/* Settings Toggle for Mobile */}
            <div className="d-lg-none mb-3">
              <Button 
                variant="outline-secondary" 
                size="sm"
                onClick={() => setIsSettingsExpanded(!isSettingsExpanded)}
              >
                <BsGear className="me-2" />
                {isSettingsExpanded ? 'Hide' : 'Show'} Settings
              </Button>
            </div>

            {/* Breadcrumb Navigation */}
            <Breadcrumb>
              <Breadcrumb.Item onClick={() => navigate('/shows')} style={{ cursor: 'pointer' }}>
                Shows
              </Breadcrumb.Item>
              <Breadcrumb.Item active>{show.title}</Breadcrumb.Item>
            </Breadcrumb>

            <div className="mb-4">
              <h1>{show.title}</h1>
              {show.notes && <p className="text-muted">{show.notes}</p>}
            </div>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)} dismissible>
            {error}
          </Alert>
        )}

        {success && (
          <Alert variant="success" onClose={() => setSuccess(null)} dismissible>
            {success}
          </Alert>
        )}

        {/* Tabs for Upcoming/Past */}
        <Tabs 
          activeKey={activeTab} 
          onSelect={(k) => setActiveTab(k as 'upcoming' | 'past')} 
          className="mb-4"
        >
          <Tab eventKey="upcoming" title={`Upcoming (${getFilteredInstances().length})`} />
          <Tab eventKey="past" title={`Past`} />
        </Tabs>

        {/* Show Instances Grid */}
        <Row>
          {/* Existing Show Instances */}
          {getFilteredInstances().map((instance) => {
            const { date, time } = formatDateTime(instance.show_date);
            const timing = calculateShowTiming(instance.performers || [], instance.show_date);
            
            return (
              <Col key={instance.id} md={12} lg={6} className="mb-4">
                <Card className="h-100">
                  <Card.Header className="d-flex justify-content-between align-items-center">
                    <div className="flex-grow-1">
                      {editingInstances.has(instance.id) ? (
                        <Form 
                          className="d-flex align-items-center gap-2"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const formData = new FormData(e.target as HTMLFormElement);
                            const newDate = formData.get('editDate') as string;
                            const newTime = formData.get('editTime') as string;
                            
                            if (newDate && newTime) {
                              const newDateTime = `${newDate}T${newTime}`;
                              await handleInlineUpdateDateTime(instance.id, newDateTime);
                            }
                          }}
                        >
                          <div>
                            <Form.Control
                              type="date"
                              name="editDate"
                              size="sm"
                              defaultValue={formatDateTime(instance.show_date).dateValue}
                              style={{ width: '150px' }}
                              required
                            />
                            <Form.Control
                              type="time"
                              name="editTime"
                              size="sm"
                              defaultValue={formatDateTime(instance.show_date).timeValue}
                              style={{ width: '100px' }}
                              className="mt-1"
                              required
                            />
                          </div>
                          <div className="d-flex gap-1">
                            <Button type="submit" variant="success" size="sm">
                              <BsCalendar />
                            </Button>
                            <Button 
                              type="button" 
                              variant="outline-secondary" 
                              size="sm"
                              onClick={() => {
                                setEditingInstances(prev => {
                                  const newSet = new Set(prev);
                                  newSet.delete(instance.id);
                                  return newSet;
                                });
                              }}
                            >
                              ×
                            </Button>
                          </div>
                        </Form>
                      ) : (
                        <div 
                          className="cursor-pointer d-flex align-items-center gap-2"
                          onClick={() => {
                            setEditingInstances(prev => {
                              const newSet = new Set(prev);
                              newSet.add(instance.id);
                              return newSet;
                            });
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <div>
                            <h5 className="mb-0 d-flex align-items-center">
                              {date}
                              <BsClock className="ms-2 text-muted" size={14} />
                            </h5>
                            <small className="text-muted">{time}</small>
                          </div>
                        </div>
                      )}
                    </div>
                    <ButtonGroup size="sm">
                      <OverlayTrigger placement="top" overlay={<Tooltip>Invite All Performers</Tooltip>}>
                        <Button 
                          variant="outline-success" 
                          onClick={() => handleInviteAllPerformers(instance.id)}
                        >
                          <BsEnvelope />
                        </Button>
                      </OverlayTrigger>
                      <OverlayTrigger placement="top" overlay={<Tooltip>Edit Show Instance</Tooltip>}>
                        <Button 
                          variant="outline-primary" 
                          onClick={() => handleEditInstance(instance)}
                        >
                          <BsPencilSquare />
                        </Button>
                      </OverlayTrigger>
                      <OverlayTrigger placement="top" overlay={<Tooltip>Delete Show Instance</Tooltip>}>
                        <Button 
                          variant="outline-danger" 
                          onClick={() => {
                            setInstanceToDelete(instance);
                            setShowDeleteModal(true);
                          }}
                        >
                          <BsTrash />
                        </Button>
                      </OverlayTrigger>
                    </ButtonGroup>
                  </Card.Header>
                  
                  <Card.Body>
                    {instance.notes && (
                      <div className="mb-3">
                        <strong>Notes:</strong> {instance.notes}
                      </div>
                    )}

                    {/* Performers List */}
                    <div className="mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <h6 className="mb-0">Performers</h6>
                        {addingPerformerToInstance === instance.id ? (
                          <Button 
                            size="sm" 
                            variant="outline-secondary"
                            onClick={() => setAddingPerformerToInstance(null)}
                          >
                            Cancel
                          </Button>
                        ) : (
                          <Button 
                            size="sm" 
                            variant="outline-primary"
                            onClick={() => setAddingPerformerToInstance(instance.id)}
                          >
                            <BsPlus className="me-1" />
                            Add Performer
                          </Button>
                        )}
                      </div>

                      {/* Inline Performer Adding Form */}
                      {addingPerformerToInstance === instance.id && (
                        <div className="border rounded p-3 mb-3 bg-light">
                          <Form 
                            onSubmit={(e) => {
                              e.preventDefault();
                              const formData = new FormData(e.target as HTMLFormElement);
                              const name = formData.get('performerName') as string;
                              const duration = formData.get('performerDuration') as string;
                              
                              if (name && duration) {
                                handleInlineAddPerformer(instance.id, name, parseInt(duration));
                              }
                            }}
                          >
                            <Row>
                              <Col md={6}>
                                <Form.Group>
                                  <Form.Label>Performer Name</Form.Label>
                                  <Form.Control
                                    type="text"
                                    name="performerName"
                                    placeholder="Enter performer name"
                                    required
                                    autoFocus
                                  />
                                </Form.Group>
                              </Col>
                              <Col md={4}>
                                <Form.Group>
                                  <Form.Label>Set Duration (minutes)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    name="performerDuration"
                                    placeholder="5"
                                    min="1"
                                    max="60"
                                    defaultValue="5"
                                    required
                                  />
                                </Form.Group>
                              </Col>
                              <Col md={2} className="d-flex align-items-end">
                                <Button type="submit" variant="success" size="sm" className="w-100">
                                  <BsPlus className="me-1" />
                                  Add
                                </Button>
                              </Col>
                            </Row>
                          </Form>
                        </div>
                      )}

                      {!instance.performers || instance.performers.length === 0 ? (
                        <p className="text-muted text-center py-3">No performers assigned yet</p>
                      ) : (
                        <PerformerList
                          performers={instance.performers.sort((a, b) => a.performance_order - b.performance_order)}
                          onReorder={(reorderedPerformers) => handleReorderPerformers(instance.id, reorderedPerformers)}
                          onInvite={handleInvitePerformer}
                          onEdit={() => {}} // Not used - using inline editing instead
                          onDelete={handleDeletePerformer}
                          getStatusBadgeVariant={getStatusBadgeVariant}
                          inlineEditingPerformerId={inlineEditingPerformerId}
                          setInlineEditingPerformerId={setInlineEditingPerformerId}
                          onInlineUpdate={handleInlineUpdatePerformer}
                        />
                      )}
                    </div>

                    {/* Show Timing Summary */}
                    {instance.performers && instance.performers.length > 0 && (
                      <div className="bg-light p-2 rounded">
                        <small>
                          <strong>Total Time:</strong> {timing.totalMinutes} minutes<br />
                          <strong>Estimated End:</strong> {timing.estimatedEndTime}
                        </small>
                      </div>
                    )}
                  </Card.Body>

                  <Card.Footer className="text-muted">
                    <small>
                      Created: {new Date(instance.created_at).toLocaleDateString()}
                    </small>
                  </Card.Footer>
                </Card>
              </Col>
            );
          })}
          
          {/* Add New Instance Card - Moved to End */}
          <Col md={12} lg={6} className="mb-4">
            <Card className="h-100 border-dashed" style={{ borderStyle: 'dashed', borderColor: '#6c757d' }}>
              <Card.Body className="d-flex flex-column justify-content-center align-items-center text-center py-5">
                <h5 className="text-muted mb-3">
                  <BsPlus size={24} className="me-2" />
                  Add New Show Instance
                </h5>
                <Button 
                  variant="primary" 
                  size="lg"
                  onClick={handleQuickCreateInstance}
                  disabled={isCreating}
                >
                  <BsPlus className="me-2" />
                  {isCreating ? 'Creating...' : 'Create New Show'}
                </Button>
                <small className="text-muted mt-2">
                  Creates a new show for next week at 7 PM
                </small>
              </Card.Body>
            </Card>
          </Col>
        </Row>



        {/* Edit Instance Modal */}
        <Modal show={showEditModal} onHide={() => setShowEditModal(false)} size="lg">
          <Modal.Header closeButton>
            <Modal.Title>Edit Show Instance</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleUpdateInstance}>
            <Modal.Body>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Show Date *</Form.Label>
                    <Form.Control
                      type="date"
                      value={instanceFormData.show_date?.split('T')[0] || ''}
                      onChange={(e) => setInstanceFormData({
                        ...instanceFormData,
                        show_date: e.target.value ? `${e.target.value}T${instanceFormData.show_date?.split('T')[1] || '19:00'}` : ''
                      })}
                      required
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Show Time *</Form.Label>
                    <Form.Control
                      type="time"
                      value={instanceFormData.show_date?.split('T')[1] || '19:00'}
                      onChange={(e) => {
                        const date = instanceFormData.show_date?.split('T')[0] || '';
                        setInstanceFormData({
                          ...instanceFormData,
                          show_date: date ? `${date}T${e.target.value}` : ''
                        });
                      }}
                      required
                    />
                  </Form.Group>
                </Col>
              </Row>
              
              <Form.Group className="mb-3">
                <Form.Label>Notes (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Enter any notes for this show instance"
                  value={instanceFormData.notes || ''}
                  onChange={(e) => setInstanceFormData({
                    ...instanceFormData,
                    notes: e.target.value
                  })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button 
                variant="secondary" 
                onClick={() => setShowEditModal(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button 
                variant="primary" 
                type="submit"
                disabled={isCreating || !instanceFormData.show_date}
              >
                {isCreating ? 'Updating...' : 'Update Instance'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>




          </Col>

          {/* Settings Column */}
          <Col xl={3} lg={4} className={`${isSettingsExpanded ? '' : 'd-none'} d-lg-block`}>
            <div className="sticky-top" style={{ top: '1rem' }}>
              <div className="border-start ps-4 ms-3">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="mb-0">Show Settings</h5>
                  <Button 
                    variant="link" 
                    size="sm" 
                    className="d-lg-none"
                    onClick={() => setIsSettingsExpanded(false)}
                  >
                    ×
                  </Button>
                </div>
                
                <Form onSubmit={handleUpdateShowSettings}>
                  <Form.Group className="mb-3">
                    <Form.Label>Default Venue Address</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={2}
                      placeholder="Enter default venue address"
                      value={showSettings.venue_address}
                      onChange={(e) => setShowSettings({
                        ...showSettings,
                        venue_address: e.target.value
                      })}
                    />
                    <Form.Text className="text-muted">
                      Default address for new instances.
                    </Form.Text>
                  </Form.Group>
                  
                  <Form.Group className="mb-3">
                    <Form.Label>Default Set Duration</Form.Label>
                    <Form.Control
                      type="number"
                      min="1"
                      max="60"
                      value={showSettings.default_set_duration_minutes}
                      onChange={(e) => setShowSettings({
                        ...showSettings,
                        default_set_duration_minutes: parseInt(e.target.value) || 5
                      })}
                    />
                    <Form.Text className="text-muted">
                      Minutes for new performers.
                    </Form.Text>
                  </Form.Group>
                  
                  <Form.Group className="mb-4">
                    <Form.Label>Invite Message Template</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      value={showSettings.default_invite_message}
                      onChange={(e) => setShowSettings({
                        ...showSettings,
                        default_invite_message: e.target.value
                      })}
                    />
                    <Form.Text className="text-muted">
                      Use {'{'}performer_name{'}'} for dynamic content.
                    </Form.Text>
                  </Form.Group>
                  
                  <div className="d-grid gap-2">
                    <Button 
                      variant="primary" 
                      type="submit"
                      disabled={!hasPendingChanges}
                    >
                      Save Settings
                    </Button>
                    <Button 
                      variant="outline-secondary"
                      onClick={handleCancelSettings}
                      disabled={!hasPendingChanges}
                    >
                      Cancel
                    </Button>
                  </div>
                </Form>
              </div>
            </div>
          </Col>

        </Row>
      </Container>
    </ProtectedRoute>
  );
}

export default ManageShow;