CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('donor', 'ngo', 'volunteer')),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_available BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE donations (
  id SERIAL PRIMARY KEY,
  donor_id INT REFERENCES users(id),
  food_type VARCHAR(100) NOT NULL,
  food_category VARCHAR(50) CHECK (food_category IN (
    'RAW_INGREDIENTS',
    'COOKED_FOOD',
    'PACKAGED_FOOD',
    'BEVERAGES',
    'OTHER'
  )),
  quantity INT NOT NULL,
  expiry_time TIMESTAMP,
  status VARCHAR(20) DEFAULT 'CREATED' CHECK (status IN ('CREATED','MATCHED','ASSIGNED','PICKED_UP','DELIVERED','CANCELLED')),
  pickup_lat DOUBLE PRECISION,
  pickup_lon DOUBLE PRECISION,
  matched_ngo_id INT REFERENCES users(id),
  matched_qty INT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE requests (
  id SERIAL PRIMARY KEY,
  ngo_id INT REFERENCES users(id),
  food_type VARCHAR(100),
  food_category VARCHAR(50) CHECK (food_category IN (
    'RAW_INGREDIENTS',
    'COOKED_FOOD',
    'PACKAGED_FOOD',
    'BEVERAGES',
    'OTHER'
  )),
  required_quantity INT NOT NULL,
  urgency VARCHAR(10) NOT NULL CHECK (urgency IN ('LOW','MEDIUM','HIGH')),
  required_by TIMESTAMP,
  status VARCHAR(20) DEFAULT 'OPEN' CHECK (status IN ('OPEN','FULFILLED','CANCELLED')),
  location_lat DOUBLE PRECISION,
  location_lon DOUBLE PRECISION,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE assignments (
  id SERIAL PRIMARY KEY,
  donation_id INT REFERENCES donations(id),
  volunteer_id INT REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED','PICKED_UP','DELIVERED')),
  assigned_at TIMESTAMP DEFAULT NOW(),
  picked_up_at TIMESTAMP,
  delivered_at TIMESTAMP
);

CREATE TABLE event_log (
  id SERIAL PRIMARY KEY,
  entity_type VARCHAR(50),
  entity_id INT,
  event TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);