INSERT INTO categories(name,description) VALUES
 ('Road Damage','Potholes and damaged roads'),
 ('Street Lighting','Broken or non-working street lights'),
 ('Garbage','Waste collection and dumping issues'),
 ('Drainage','Blocked drains and flooding'),
 ('Water Supply','Water leaks and supply problems')
ON CONFLICT(name) DO NOTHING;
