const axios = require('axios');
const db = require('../config/database');
require('dotenv').config();

const API_KEY = process.env.OPENWEATHER_API_KEY;
const CACHE_DURATION = 10; // minutes

// Get current weather
exports.getCurrentWeather = async (req, res) => {
  try {
    const city = req.query.city || req.params.city || 'Lagos';

    // Check cache first
    const [cached] = await db.query(
      `SELECT weather_data, updated_at 
       FROM weather_cache 
       WHERE city = ? 
       AND updated_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [city, CACHE_DURATION]
    );

    if (cached.length > 0) {
      console.log(`✅ Cache hit for ${city}`);
      return res.json(JSON.parse(cached[0].weather_data));
    }

    // Fetch from OpenWeatherMap API
    console.log(`🌐 Fetching weather for ${city} from API`);
    const response = await axios.get(
      `https://api.openweathermap.org/data/2.5/weather`,
      {
        params: {
          q: city,
          units: 'metric',
          appid: API_KEY
        }
      }
    );

    const weatherData = response.data;

    // Save to cache
    await db.query(
      `INSERT INTO weather_cache (city, weather_data) 
       VALUES (?, ?) 
       ON DUPLICATE KEY UPDATE weather_data = ?, updated_at = NOW()`,
      [city, JSON.stringify(weatherData), JSON.stringify(weatherData)]
    );

    // Update search history
    await db.query(
      `INSERT INTO search_history (city, search_count) 
       VALUES (?, 1) 
       ON DUPLICATE KEY UPDATE search_count = search_count + 1, last_searched = NOW()`,
      [city]
    );

    res.json(weatherData);
  } catch (error) {
    console.error('❌ Error fetching weather:', error.message);
    
    if (error.response) {
      res.status(error.response.status).json({
        error: error.response.data.message || 'Failed to fetch weather data'
      });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
};

// Get weather forecast
exports.getForecast = async (req, res) => {
  try {
    const city = req.query.city || req.params.city || 'Lagos';

    // Check cache
    const [cached] = await db.query(
      `SELECT forecast_data, updated_at 
       FROM weather_cache 
       WHERE city = ? 
       AND forecast_data IS NOT NULL
       AND updated_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [city, CACHE_DURATION]
    );

    if (cached.length > 0 && cached[0].forecast_data) {
      console.log(`✅ Cache hit for ${city} forecast`);
      return res.json(JSON.parse(cached[0].forecast_data));
    }

    // Fetch from OpenWeatherMap API
    console.log(`🌐 Fetching forecast for ${city} from API`);
    const response = await axios.get(
      `https://api.openweathermap.org/data/2.5/forecast`,
      {
        params: {
          q: city,
          units: 'metric',
          appid: API_KEY
        }
      }
    );

    const forecastData = response.data;

    // Update cache
    await db.query(
      `INSERT INTO weather_cache (city, forecast_data) 
       VALUES (?, ?) 
       ON DUPLICATE KEY UPDATE forecast_data = ?, updated_at = NOW()`,
      [city, JSON.stringify(forecastData), JSON.stringify(forecastData)]
    );

    res.json(forecastData);
  } catch (error) {
    console.error('❌ Error fetching forecast:', error.message);
    
    if (error.response) {
      res.status(error.response.status).json({
        error: error.response.data.message || 'Failed to fetch forecast data'
      });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
};

// Get search history
exports.getSearchHistory = async (req, res) => {
  try {
    const [history] = await db.query(
      `SELECT city, search_count, last_searched 
       FROM search_history 
       ORDER BY search_count DESC 
       LIMIT 10`
    );
    res.json(history);
  } catch (error) {
    console.error('❌ Error fetching history:', error.message);
    res.status(500).json({ error: 'Failed to fetch search history' });
  }
};

// Clear cache
exports.clearCache = async (req, res) => {
  try {
    await db.query('DELETE FROM weather_cache');
    res.json({ message: 'Cache cleared successfully' });
  } catch (error) {
    console.error('❌ Error clearing cache:', error.message);
    res.status(500).json({ error: 'Failed to clear cache' });
  }
};