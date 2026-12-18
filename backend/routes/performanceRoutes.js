const router=require('express').Router();
const {authenticateToken,authorizeRoles}=require('../middleware/authMiddleware');
const c=require('../controllers/performanceController');
router.use(authenticateToken,authorizeRoles('admin','field_officer','finance_officer'));
router.get('/',c.overview);
router.post('/officers/:id/target',authorizeRoles('admin'),c.setTarget);
router.post('/officers/:id/finalize',authorizeRoles('admin'),c.finalize);
module.exports=router;
