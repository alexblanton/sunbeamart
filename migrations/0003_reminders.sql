-- Real dates for scheduling reminders, and the starting reminder emails.
ALTER TABLE events ADD COLUMN start_date TEXT; -- YYYY-MM-DD, first day
ALTER TABLE events ADD COLUMN end_date TEXT;   -- YYYY-MM-DD, last day

-- send_offset_hours: hours relative to the event (negative = before the first day, positive = after the last day).
-- NULL = sent right away. Texts may use {{parent}} {{campers}} {{camp}} {{dates}} {{time}} {{where}}.
INSERT INTO email_templates (key, subject, body, enabled, send_offset_hours) VALUES
('confirmation', 'You''re registered for {{camp}}',
'Hi {{parent}},

Thank you for registering {{campers}} for {{camp}}! Your spot is confirmed and your payment was received.

When: {{dates}} {{time}}
Where: {{where}}

We''ll send a reminder before camp starts. Just reply to this email with any questions.

Creative sunshine for your soul,
Sunbeam Art House', 1, NULL),
('what_to_bring', 'What to bring to {{camp}}',
'Hi {{parent}},

{{camp}} starts in one week ({{dates}} {{time}} at {{where}}).

Please send {{campers}} in clothes that can get messy, with a water bottle. We provide all the art supplies.

See you soon,
Sunbeam Art House', 1, -168),
('day_before', 'Tomorrow: {{camp}}',
'Hi {{parent}},

A quick reminder that {{camp}} starts tomorrow ({{dates}} {{time}} at {{where}}).

See you there!
Sunbeam Art House', 1, -24),
('thank_you', 'Thank you from Sunbeam Art House',
'Hi {{parent}},

Thank you for spending {{camp}} with us. We loved having {{campers}} in the studio!

We''d love to see you at the next camp or event. Watch for new dates on our website.

Sunbeam Art House', 1, 24);
