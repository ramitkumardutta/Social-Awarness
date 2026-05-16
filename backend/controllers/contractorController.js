const { emitNotification } = require('../services/socketService');
const {
  createWorkOrder,
  getWorkOrderById,
  listWorkOrders,
  updateWorkOrder,
  findContractorById,
  updateContractorScore,
} = require('../models/contractorModel');

const createWorkOrderHandler = async (req, res, next) => {
  try {
    const { issue_id, contractor_id, department_id, estimated_cost } = req.body;
    const payload = {
      issue_id,
      contractor_id,
      department_id,
      estimated_cost,
      status: 'pending',
    };
    const workOrder = await createWorkOrder(payload);
    emitNotification('workorder.created', { workOrderId: workOrder.id, issueId: issue_id });
    res.status(201).json({ success: true, workOrder });
  } catch (error) {
    next(error);
  }
};

const uploadProofHandler = async (req, res, next) => {
  try {
    const { work_order_id, type } = req.body;
    const workOrder = await getWorkOrderById(work_order_id);
    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    if (!req.file || !req.file.path) {
      return res.status(400).json({ message: 'File upload failed' });
    }

    const uploadedUrl = req.file.path;
    const publicId = req.file.filename || req.file.public_id || null;
    const updatePayload = {};
    if (type === 'before') {
      updatePayload.before_image_url = uploadedUrl;
      updatePayload.before_geo_lat = req.body.geo_lat || workOrder.before_geo_lat;
      updatePayload.before_geo_lng = req.body.geo_lng || workOrder.before_geo_lng;
      updatePayload.status = 'proof_submitted';
    } else {
      updatePayload.after_image_url = uploadedUrl;
      updatePayload.after_geo_lat = req.body.geo_lat || workOrder.after_geo_lat;
      updatePayload.after_geo_lng = req.body.geo_lng || workOrder.after_geo_lng;
      updatePayload.status = 'proof_submitted';
    }

    const updated = await updateWorkOrder(work_order_id, updatePayload);
    emitNotification('workorder.proof_uploaded', { workOrderId: updated.id, type });
    res.json({ success: true, workOrder: updated });
  } catch (error) {
    next(error);
  }
};

const listWorkOrdersHandler = async (req, res, next) => {
  try {
    const contractorId = req.query.contractorId || null;
    const issueId = req.query.issueId || null;
    const orders = await listWorkOrders({ contractorId, issueId });
    res.json({ success: true, workOrders: orders });
  } catch (error) {
    next(error);
  }
};

const updateContractorScoreHandler = async (req, res, next) => {
  try {
    const { contractorId, scoreDelta } = req.body;
    const contractor = await findContractorById(contractorId);
    if (!contractor) {
      return res.status(404).json({ message: 'Contractor not found' });
    }

    const updated = await updateContractorScore(contractorId, parseFloat(scoreDelta) || 0);
    res.json({ success: true, contractor: updated });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createWorkOrderHandler,
  uploadProofHandler,
  listWorkOrdersHandler,
  updateContractorScoreHandler,
};
