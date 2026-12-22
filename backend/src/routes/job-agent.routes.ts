import { Router } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { JobAgentController } from '../controllers/job-agent.controller';
import { applyDiscoveredJobSchema, getAgentJobsSchema, n8nNotifySchema, updateAgentPreferencesSchema } from '../validators/job-agent.validator';

const router = Router();
router.post('/cron-scan', JobAgentController.cronScan);
router.post('/n8n-notify', JobAgentController.requireN8nSecret, validateRequest(n8nNotifySchema), JobAgentController.n8nNotify);
router.use(authenticateToken, requireRole('JOB_SEEKER'));
router.get('/preferences', JobAgentController.getPreferences);
router.put('/preferences', validateRequest(updateAgentPreferencesSchema), JobAgentController.updatePreferences);
router.post('/scan', JobAgentController.scan);
router.get('/jobs', validateRequest(getAgentJobsSchema), JobAgentController.jobs);
router.post('/jobs/:id/apply', validateRequest(applyDiscoveredJobSchema), JobAgentController.apply);
router.post('/jobs/:id/approve-apply', validateRequest(applyDiscoveredJobSchema), JobAgentController.approveApply);
router.post('/jobs/:id/skip', JobAgentController.skip);
router.post('/jobs/:id/interview', JobAgentController.interview);
export default router;
