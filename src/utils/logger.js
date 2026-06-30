const pool = require('../config/db');

/**
 * Logs a system event to the database for auditing.
 * @param {string} entityType - e.g., 'donation', 'assignment', 'user'
 * @param {number} entityId - The ID of the record being logged
 * @param {string} event - Description of what happened
 */
const logEvent = async (entityType, entityId, event) => {
  try {
    await pool.query(
      `INSERT INTO event_log (entity_type, entity_id, event) VALUES ($1, $2, $3)`,
      [entityType, entityId, event]
    );
  } catch (err) {
    // We log to console if the DB log fails so we don't crash the main process
    console.error('Failed to write to event_log:', err.message);
  }
};

module.exports = { logEvent };