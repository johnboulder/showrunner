import React, { useState } from 'react';
import { 
  Card, 
  Badge, 
  Button, 
  Row, 
  Col, 
  Modal, 
  Form, 
  Alert,
  ProgressBar,
  Dropdown,
  ListGroup
} from 'react-bootstrap';
import type { 
  ShowInstance, 
  InstanceStatus, 
  PerformerAssignment 
} from '../services/showsService';

interface ShowInstanceCardProps {
  instance: ShowInstance;
  onEdit?: (instance: ShowInstance) => void;
  onDelete?: (instanceId: string) => void;
  onUpdateStatus?: (instanceId: string, status: InstanceStatus) => void;
  onRecordSales?: (instanceId: string, ticketsSold: number, revenue: number) => void;
  onManagePerformers?: (instance: ShowInstance) => void;
  showDetailedInfo?: boolean;
}

export const ShowInstanceCard: React.FC<ShowInstanceCardProps> = ({
  instance,
  onEdit,
  onDelete,
  onUpdateStatus,
  onRecordSales,
  onManagePerformers,
  showDetailedInfo = true
}) => {
  const [showSalesModal, setShowSalesModal] = useState(false);
  const [ticketsSold, setTicketsSold] = useState(instance.tickets_sold || 0);
  const [revenue, setRevenue] = useState(instance.revenue || 0);

  const getStatusColor = (status: InstanceStatus): string => {
    switch (status) {
      case 'scheduled': return 'primary';
      case 'confirmed': return 'success';
      case 'in_progress': return 'warning';
      case 'completed': return 'info';
      case 'cancelled': return 'danger';
      default: return 'secondary';
    }
  };

  const formatDateTime = (dateTimeString: string) => {
    const date = new Date(dateTimeString);
    return {
      date: date.toLocaleDateString('en-US', { 
        weekday: 'short',
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      }),
      time: date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
      })
    };
  };

  const formatCurrency = (amount?: number): string => {
    if (!amount) return '$0.00';
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  };

  const getCapacityPercentage = (): number => {
    if (!instance.max_capacity || !instance.tickets_sold) return 0;
    return Math.min((instance.tickets_sold / instance.max_capacity) * 100, 100);
  };

  const handleSalesSubmit = () => {
    if (onRecordSales) {
      onRecordSales(instance.id, ticketsSold, revenue);
    }
    setShowSalesModal(false);
  };

  const { date, time } = formatDateTime(instance.show_date);
  const capacityPercentage = getCapacityPercentage();
  const isUpcoming = new Date(instance.show_date) > new Date();
  const isPast = new Date(instance.show_date) < new Date();

  return (
    <>
      <Card className={`h-100 ${isPast ? 'bg-light' : ''}`}>
        <Card.Header className="d-flex justify-content-between align-items-center pb-2">
          <div className="d-flex gap-2 align-items-center">
            <Badge bg={getStatusColor(instance.status)}>
              {instance.status.replace('_', ' ')}
            </Badge>
            {isUpcoming && (
              <Badge bg="warning" pill>
                Upcoming
              </Badge>
            )}
            {isPast && instance.status !== 'completed' && (
              <Badge bg="secondary" pill>
                Past
              </Badge>
            )}
          </div>
          
          <Dropdown align="end">
            <Dropdown.Toggle variant="outline-secondary" size="sm" id="dropdown-instance-actions">
              Actions
            </Dropdown.Toggle>
            <Dropdown.Menu>
              {onEdit && (
                <Dropdown.Item onClick={() => onEdit(instance)}>
                  Edit Details
                </Dropdown.Item>
              )}
              {onUpdateStatus && (
                <Dropdown.Divider />
              )}
              {onUpdateStatus && instance.status !== 'confirmed' && (
                <Dropdown.Item onClick={() => onUpdateStatus(instance.id, 'confirmed')}>
                  Mark Confirmed
                </Dropdown.Item>
              )}
              {onUpdateStatus && instance.status !== 'completed' && isPast && (
                <Dropdown.Item onClick={() => onUpdateStatus(instance.id, 'completed')}>
                  Mark Completed
                </Dropdown.Item>
              )}
              {onUpdateStatus && instance.status !== 'cancelled' && (
                <Dropdown.Item onClick={() => onUpdateStatus(instance.id, 'cancelled')}>
                  Cancel Show
                </Dropdown.Item>
              )}
              <Dropdown.Divider />
              <Dropdown.Item onClick={() => setShowSalesModal(true)}>
                Record Ticket Sales
              </Dropdown.Item>
              {onManagePerformers && (
                <Dropdown.Item onClick={() => onManagePerformers(instance)}>
                  Manage Performers
                </Dropdown.Item>
              )}
              {onDelete && (
                <>
                  <Dropdown.Divider />
                  <Dropdown.Item 
                    className="text-danger" 
                    onClick={() => onDelete(instance.id)}
                  >
                    Delete Instance
                  </Dropdown.Item>
                </>
              )}
            </Dropdown.Menu>
          </Dropdown>
        </Card.Header>
        
        <Card.Body>
          {/* Date & Time */}
          <div className="mb-3">
            <h5 className="mb-1 text-primary">{date}</h5>
            <h6 className="text-muted mb-0">{time}</h6>
          </div>

          {/* Venue Information */}
          {instance.venue_name && (
            <div className="mb-3">
              <strong className="d-block">{instance.venue_name}</strong>
              {instance.venue_address && (
                <small className="text-muted">{instance.venue_address}</small>
              )}
            </div>
          )}

          {showDetailedInfo && (
            <>
              {/* Financial Information */}
              <Row className="g-2 mb-3">
                <Col xs={6}>
                  <div className="d-flex justify-content-between">
                    <small className="text-muted">Ticket Price:</small>
                    <small><strong>{formatCurrency(instance.ticket_price)}</strong></small>
                  </div>
                </Col>
                <Col xs={6}>
                  <div className="d-flex justify-content-between">
                    <small className="text-muted">Revenue:</small>
                    <small><strong>{formatCurrency(instance.revenue)}</strong></small>
                  </div>
                </Col>
                <Col xs={6}>
                  <div className="d-flex justify-content-between">
                    <small className="text-muted">Sold:</small>
                    <small><strong>{instance.tickets_sold || 0}</strong></small>
                  </div>
                </Col>
                <Col xs={6}>
                  <div className="d-flex justify-content-between">
                    <small className="text-muted">Capacity:</small>
                    <small><strong>{instance.max_capacity || 'TBD'}</strong></small>
                  </div>
                </Col>
              </Row>

              {/* Capacity Progress */}
              {instance.max_capacity && instance.tickets_sold !== undefined && (
                <div className="mb-3">
                  <div className="d-flex justify-content-between mb-1">
                    <small className="text-muted">Capacity</small>
                    <small className="text-muted">{Math.round(capacityPercentage)}%</small>
                  </div>
                  <ProgressBar 
                    variant={capacityPercentage > 80 ? "success" : capacityPercentage > 50 ? "warning" : "info"}
                    now={capacityPercentage}
                    style={{ height: '6px' }}
                  />
                </div>
              )}

              {/* Performers */}
              {instance.performers && instance.performers.length > 0 && (
                <div className="mb-3">
                  <small className="text-muted d-block mb-2">Performers:</small>
                  <ListGroup variant="flush" className="small">
                    {instance.performers.slice(0, 3).map((performer) => (
                      <ListGroup.Item 
                        key={performer.id} 
                        className="px-0 py-1 d-flex justify-content-between"
                      >
                        <div>
                          <strong>{performer.performer_name}</strong>
                          <small className="text-muted ms-2">({performer.role})</small>
                        </div>
                        <Badge 
                          bg={performer.status === 'confirmed' ? 'success' : 
                              performer.status === 'pending' ? 'warning' : 'danger'}
                          pill
                        >
                          {performer.status}
                        </Badge>
                      </ListGroup.Item>
                    ))}
                    {instance.performers.length > 3 && (
                      <ListGroup.Item className="px-0 py-1 text-center">
                        <small className="text-muted">
                          +{instance.performers.length - 3} more performers
                        </small>
                      </ListGroup.Item>
                    )}
                  </ListGroup>
                </div>
              )}
            </>
          )}

          {/* Notes */}
          {instance.notes && (
            <div className="mb-3">
              <small className="text-muted d-block mb-1">Notes:</small>
              <small className="text-secondary">{instance.notes}</small>
            </div>
          )}

          {/* Created Date */}
          <div className="mt-auto">
            <small className="text-muted">
              Created: {new Date(instance.created_at).toLocaleDateString()}
            </small>
          </div>
        </Card.Body>
      </Card>

      {/* Sales Recording Modal */}
      <Modal show={showSalesModal} onHide={() => setShowSalesModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Record Ticket Sales</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="info" className="small">
            Update the ticket sales and revenue for this show instance.
          </Alert>
          
          <Form.Group className="mb-3">
            <Form.Label>Tickets Sold</Form.Label>
            <Form.Control
              type="number"
              min="0"
              max={instance.max_capacity}
              value={ticketsSold}
              onChange={(e) => setTicketsSold(Number(e.target.value))}
            />
            {instance.max_capacity && (
              <Form.Text className="text-muted">
                Maximum capacity: {instance.max_capacity} tickets
              </Form.Text>
            )}
          </Form.Group>
          
          <Form.Group className="mb-3">
            <Form.Label>Total Revenue</Form.Label>
            <Form.Control
              type="number"
              min="0"
              step="0.01"
              value={revenue}
              onChange={(e) => setRevenue(Number(e.target.value))}
            />
            {instance.ticket_price && (
              <Form.Text className="text-muted">
                Expected: {formatCurrency(ticketsSold * instance.ticket_price)} 
                (at {formatCurrency(instance.ticket_price)} per ticket)
              </Form.Text>
            )}
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowSalesModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSalesSubmit}>
            Record Sales
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};