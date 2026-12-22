import { Router } from 'express';
import {
  login,
  me,
  createEmployee,
  listUsers,
  updateUser,
  updateUserVisibility,
  getVisibilityOptions,
} from '../controllers/authController.js';
import { createDataset, listDatasets, getDataset, deleteDataset } from '../controllers/datasetController.js';
import { createShipment, listShipments, toggleExclusion } from '../controllers/shipmentController.js';
import { kpis, analytics } from '../controllers/dashboardController.js';
import { syncSheet } from '../controllers/syncSheetController.js';
import { authenticate, requireAdmin, requireRoles } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/auth/login', asyncHandler(login));
router.get('/auth/me', authenticate, asyncHandler(me));
router.post('/sync-sheet', asyncHandler(syncSheet));

// Admin-only user & visibility management
router.get('/users', authenticate, requireAdmin, asyncHandler(listUsers));
router.post('/users', authenticate, requireAdmin, asyncHandler(createEmployee));
router.patch('/users/:id', authenticate, requireAdmin, asyncHandler(updateUser));
router.put('/users/:id/visibility', authenticate, requireAdmin, asyncHandler(updateUserVisibility));
router.get('/admin/visibility-options', authenticate, requireAdmin, asyncHandler(getVisibilityOptions));

router.use(authenticate);

// Datasets (write/delete restricted to ADMIN and EMPLOYEE)
router.post('/datasets', requireRoles('ADMIN', 'EMPLOYEE'), asyncHandler(createDataset));
router.get('/datasets', asyncHandler(listDatasets));
router.get('/datasets/:id', asyncHandler(getDataset));
router.delete('/datasets/:id', requireRoles('ADMIN', 'EMPLOYEE'), asyncHandler(deleteDataset));

// Shipments (manual entry & exclusions restricted to ADMIN and EMPLOYEE)
router.post('/shipments', requireRoles('ADMIN', 'EMPLOYEE'), asyncHandler(createShipment));
router.get('/shipments', asyncHandler(listShipments));
router.patch('/shipments/:id/exclusion', requireRoles('ADMIN', 'EMPLOYEE'), asyncHandler(toggleExclusion));

// Dashboard analytics
router.get('/dashboard/kpis', asyncHandler(kpis));
router.get('/dashboard/analytics', asyncHandler(analytics));

export default router;
