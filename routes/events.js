// BloodBond Backend - Event routes (Upcoming Events & Drives)
// GET    /api/events      - public: all events, soonest first
// POST   /api/events      - Admin only: add a new event
// PUT    /api/events/:id  - Admin only: edit an event
// DELETE /api/events/:id  - Admin only: delete an event
// The admin manages events from the dashboard; the home page shows them.

const express = require('express');
const { getPool, sql } = require('../config/db');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Shape one row the way the frontend expects it (camelCase).
// EventDate is sent as 'YYYY-MM-DD' so the date never shifts a day
// because of time zones.
function mapEvent(r) {
  return {
    eventId: r.EventID,
    title: r.Title,
    eventDate: r.EventDate ? new Date(r.EventDate).toISOString().slice(0, 10) : null,
    timeText: r.TimeText,
    venue: r.Venue,
  };
}

// Event list - public, no login needed. Home page shows these cards.
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(
      'SELECT EventID, Title, EventDate, TimeText, Venue ' +
      'FROM Events ORDER BY EventDate ASC, EventID ASC'
    );
    res.json(result.recordset.map(mapEvent));
  } catch (err) {
    console.error('Event list error:', err.message);
    res.status(500).json({ message: 'Could not load events.' });
  }
});

// Add a new event - Admin only. Title and date are required.
router.post('/', auth, requireRole('Admin'), async (req, res) => {
  const { title, eventDate, timeText, venue } = req.body;
  if (!title || !title.trim() || !eventDate) {
    return res.status(400).json({ message: 'Event title and date are required.' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Title', sql.NVarChar(200), title.trim())
      .input('EventDate', sql.Date, eventDate)
      .input('TimeText', sql.NVarChar(100), timeText || null)
      .input('Venue', sql.NVarChar(300), venue || null)
      .query(
        'INSERT INTO Events (Title, EventDate, TimeText, Venue) ' +
        'OUTPUT INSERTED.EventID, INSERTED.Title, INSERTED.EventDate, INSERTED.TimeText, INSERTED.Venue ' +
        'VALUES (@Title, @EventDate, @TimeText, @Venue)'
      );
    res.status(201).json({ message: 'Event added.', event: mapEvent(result.recordset[0]) });
  } catch (err) {
    console.error('Add event error:', err.message);
    res.status(500).json({ message: 'Could not add the event.' });
  }
});

// Edit an event - Admin only.
router.put('/:id', auth, requireRole('Admin'), async (req, res) => {
  const { title, eventDate, timeText, venue } = req.body;
  if (!title || !title.trim() || !eventDate) {
    return res.status(400).json({ message: 'Event title and date are required.' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('EventID', sql.Int, Number(req.params.id))
      .input('Title', sql.NVarChar(200), title.trim())
      .input('EventDate', sql.Date, eventDate)
      .input('TimeText', sql.NVarChar(100), timeText || null)
      .input('Venue', sql.NVarChar(300), venue || null)
      .query(
        'UPDATE Events SET Title = @Title, EventDate = @EventDate, ' +
        'TimeText = @TimeText, Venue = @Venue WHERE EventID = @EventID'
      );
    if (!result.rowsAffected || result.rowsAffected[0] === 0) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    res.json({ message: 'Event updated.' });
  } catch (err) {
    console.error('Update event error:', err.message);
    res.status(500).json({ message: 'Could not update the event.' });
  }
});

// Delete an event - Admin only.
router.delete('/:id', auth, requireRole('Admin'), async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('EventID', sql.Int, Number(req.params.id))
      .query('DELETE FROM Events WHERE EventID = @EventID');
    if (!result.rowsAffected || result.rowsAffected[0] === 0) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    res.json({ message: 'Event deleted.' });
  } catch (err) {
    console.error('Delete event error:', err.message);
    res.status(500).json({ message: 'Could not delete the event.' });
  }
});

module.exports = router;
