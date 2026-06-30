const { Queue } = require('bullmq')

const connection = {
  host: '127.0.0.1',
  port: 6379
}

const assignmentQueue = new Queue('assignment-queue', { connection })

module.exports = assignmentQueue