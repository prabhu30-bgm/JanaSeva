import express from 'express';
import { getCategories, getCategoryById } from '../controllers/catalogueController.js';

const router = express.Router();

router.get('/categories', getCategories);
router.get('/categories/:id', getCategoryById);

export default router;

