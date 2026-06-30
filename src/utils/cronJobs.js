const cron = require('node-cron');
const pool = require('../config/db');
const { logEvent } = require('./logger');

// This expression '0 * * * *' means "Run at minute 0 past every hour" (e.g., 1:00, 2:00, 3:00)
// For testing purposes, you could use '*/5 * * * *' to run it every 5 minutes.
const startCronJobs = () => {
  cron.schedule('0 * * * *', async () => {
    console.log('🧹 [System Cron] Running Expiry Check...');
    
    try {
      // 1. Find and update donations that are past their expiry time
      // We only care about items that haven't been picked up yet (CREATED or MATCHED)
      const result = await pool.query(
        `UPDATE donations 
         SET status = 'CANCELLED' 
         WHERE expiry_time < NOW() AND status IN ('CREATED', 'MATCHED')
         RETURNING id`
      );

      // 2. Log the cleanup in our audit trail
      for (const row of result.rows) {
        await logEvent('donation', row.id, 'Donation automatically expired by system cron.');
      }
      
      if (result.rowCount > 0) {
        console.log(`✅ [System Cron] Cleaned up ${result.rowCount} expired donations.`);
      } else {
        console.log('✅ [System Cron] No expired donations found.');
      }

    } catch (err) {
      console.error('❌ [System Cron] Error:', err.message);
    }
  });
  
  console.log('🕒 Cron jobs initialized. Expiry checker standing by.');
};

module.exports = startCronJobs;