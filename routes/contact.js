// BloodBond Backend - Contact message routes (Contact Us page)
// POST   /api/contact          - public: save a message from the Contact page
// GET    /api/contact          - Admin only: all messages, newest first
// PUT    /api/contact/:id/read - Admin only: mark a message as read
// DELETE /api/contact/:id      - Admin only: delete a message

const express = require('express');
const { getPool, sql } = require('../config/db');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Shape one row the way the frontend expects it (camelCase).
function mapMessage(r) {
  return {
    messageId: r.MessageID,
    fullName: r.FullName,
    email: r.Email,
    message: r.Message,
    isRead: !!r.IsRead,
    createdAt: r.CreatedAt,
  };
}

// Save a contact message. Anyone can send one (no login needed),
// but name, a valid-looking email and a message are required.
router.post('/', async (req, res) => {
  const fullName = (req.body.fullName || '').trim();
  const email = (req.body.email || '').trim();
  const message = (req.body.message || '').trim();

  if (!fullName || !email || !message) {
    return res.status(400).json({ message: 'Name, email and message - all are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (fullName.length > 100 || email.length > 150 || message.length > 3000) {
    return res.status(400).json({ message: 'Message is too long.' });
  }

  try {
    const pool = await getPool();
    await pool.request()
      .input('FullName', sql.NVarChar(100), fullName)
      .input('Email', sql.NVarChar(150), email)
      .input('Message', sql.NVarChar(sql.MAX), message)
      .query(
        'INSERT INTO ContactMessages (FullName, Email, Message) ' +
        'VALUES (@FullName, @Email, @Message)'
      );
    res.status(201).json({ message: 'Message received. Thank you!' });
  } catch (err) {
    console.error('Contact message save error:', err.message);
    res.status(500).json({ message: 'Could not send the message. Please try again.' });
  }
});

// All messages - Admin only, newest first.
router.get('/', auth, requireRole('Admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(
      'SELECT MessageID, FullName, Email, Message, IsRead, CreatedAt ' +
      'FROM ContactMessages ORDER BY CreatedAt DESC, MessageID DESC'
    );
    res.json(result.recordset.map(mapMessage));
  } catch (err) {
    console.error('Contact message list error:', err.message);
    res.status(500).json({ message: 'Could not load messages.' });
  }
});

// Mark one message as read - Admin only.
router.put('/:id/read', auth, requireRole('Admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('MessageID', sql.Int, Number(req.params.id))
      .query('UPDATE ContactMessages SET IsRead = 1 WHERE MessageID = @MessageID');
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ message: 'Message not found.' });
    }
    res.json({ message: 'Marked as read.' });
  } catch (err) {
    console.error('Contact message read error:', err.message);
    res.status(500).json({ message: 'Could not update the message.' });
  }
});

// Delete one message - Admin only.
router.delete('/:id', auth, requireRole('Admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('MessageID', sql.Int, Number(req.params.id))
      .query('DELETE FROM ContactMessages WHERE MessageID = @MessageID');
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ message: 'Message not found.' });
    }
    res.json({ message: 'Message deleted.' });
  } catch (err) {
    console.error('Contact message delete error:', err.message);
    res.status(500).json({ message: 'Could not delete the message.' });
  }
});

module.exports = router;
