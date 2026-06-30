const validTransitions = {
  CREATED: ['MATCHED', 'CANCELLED'],
  MATCHED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: []
}

function canTransition(currentStatus, newStatus) {
  const allowed = validTransitions[currentStatus]
  return allowed && allowed.includes(newStatus)
}

function transition(currentStatus, newStatus) {
  if (!canTransition(currentStatus, newStatus)) {
    throw new Error(
      `Invalid transition: ${currentStatus} → ${newStatus}`
    )
  }
  return newStatus
}

module.exports = { transition, canTransition }