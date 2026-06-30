// src/utils/statusMapper.js
export const getStatusUI = (status) => {
  switch (status) {
    case 'CREATED':
      return {
        label: 'Awaiting Match',
        message: 'Searching for a nearby NGO to accept your donation...',
        color: 'text-amber-600 bg-amber-50 border-amber-100',
        isPulsing: false
      };
    case 'MATCHED':
      return {
        label: 'NGO Found',
        message: 'Finding a nearby delivery partner to pick up the food...',
        color: 'text-blue-600 bg-blue-50 border-blue-200',
        isPulsing: true 
      };
    case 'ASSIGNED':
      return {
        label: 'Partner Assigned',
        message: 'A volunteer is heading to the pickup location.',
        color: 'text-purple-600 bg-purple-50 border-purple-100',
        isPulsing: false
      };
    case 'PICKED_UP':
      return {
        label: 'In Transit',
        message: 'The food has been picked up and is on the move!',
        color: 'text-orange-600 bg-orange-50 border-orange-100',
        isPulsing: false
      };
    case 'DELIVERED':
      return {
        label: 'Delivered',
        message: 'Mission accomplished! The food has been delivered.',
        color: 'text-green-600 bg-green-50 border-green-100',
        isPulsing: false
      };
    default:
      return { label: status, message: '', color: 'bg-gray-100', isPulsing: false };
  }
};