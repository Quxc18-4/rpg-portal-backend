const contentService = require('./content.service');
const ApiResponse = require('../../utils/apiResponse.util');

class ContentController {
  // Upload ảnh / banner / video demo kỹ năng
  uploadMedia(req, res) {
    return ApiResponse.success(res, req.uploadedMedia, 'UPLOAD_SUCCESS', 201);
  }

  // Posts
  async getPosts(req, res, next) {
    try {
      const data = await contentService.listPosts(req.query);
      return ApiResponse.success(res, data, 'POSTS_SUCCESS');
    } catch (error) {
      next(error);
    }
  }

  async getPostDetail(req, res, next) {
    try {
      const data = await contentService.getPostById(req.params.id);
      return ApiResponse.success(res, data, 'POST_DETAIL_SUCCESS');
    } catch (error) {
      next(error);
    }
  }

  async createPost(req, res, next) {
    try {
      const data = await contentService.createPost(req.body, req.user);
      return ApiResponse.success(res, data, 'POST_CREATED', 201);
    } catch (error) {
      next(error);
    }
  }

  async updatePost(req, res, next) {
    try {
      const data = await contentService.updatePost(req.params.id, req.body);
      return ApiResponse.success(res, data, 'POST_UPDATED');
    } catch (error) {
      next(error);
    }
  }

  async deletePost(req, res, next) {
    try {
      const data = await contentService.deletePost(req.params.id);
      return ApiResponse.success(res, data, 'POST_DELETED');
    } catch (error) {
      next(error);
    }
  }

  // Classes
  async getClasses(req, res, next) {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const data = await contentService.listClasses({ includeInactive });
      return ApiResponse.success(res, data, 'CLASSES_SUCCESS');
    } catch (error) {
      next(error);
    }
  }

  async getClassDetail(req, res, next) {
    try {
      const data = await contentService.getClassByCode(req.params.code);
      return ApiResponse.success(res, data, 'CLASS_DETAIL_SUCCESS');
    } catch (error) {
      next(error);
    }
  }

  async createClass(req, res, next) {
    try {
      const data = await contentService.createClass(req.body);
      return ApiResponse.success(res, data, 'CLASS_CREATED', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateClass(req, res, next) {
    try {
      const data = await contentService.updateClass(req.params.code, req.body);
      return ApiResponse.success(res, data, 'CLASS_UPDATED');
    } catch (error) {
      next(error);
    }
  }

  async deleteClass(req, res, next) {
    try {
      const data = await contentService.deleteClass(req.params.code);
      return ApiResponse.success(res, data, 'CLASS_DELETED');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ContentController();