const express = require('express');
const router = express.Router();
const weatherController = require('../controllers/weatherController');

// Weather routes
router.get('/weather', weatherController.getCurrentWeather);
router.get('/weather/:city', weatherController.getCurrentWeather);
router.get('/forecast', weatherController.getForecast);
router.get('/forecast/:city', weatherController.getForecast);

// Utility routes
router.get('/history', weatherController.getSearchHistory);
router.delete('/cache', weatherController.clearCache);

module.exports = router;