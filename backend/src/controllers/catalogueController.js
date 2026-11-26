import Category from '../models/Category.js';
import { successResponse, errorResponse } from '../utils/response.js';

export const getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true });
    return successResponse(res, {
      categories: categories.map((c) => c.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = await Category.findOne({
      $or: [
        { categoryId: id.toLowerCase() },
        { code: id.toLowerCase() },
        { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
      ]
    });

    if (!category) {
      return errorResponse(res, `Category ${id} not found.`, 404, 'CATEGORY_NOT_FOUND');
    }

    return successResponse(res, { category: category.toJSON() });
  } catch (err) {
    next(err);
  }
};

