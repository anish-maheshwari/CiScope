const app = require('./app');

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`\n🔬 CIScope server running at http://localhost:${PORT}`);
  console.log(`   POST /api/scan   — Upload CI log for analysis`);
  console.log(`   GET  /api/demo   — Load demo pipeline (type=slow|optimized)\n`);
});
