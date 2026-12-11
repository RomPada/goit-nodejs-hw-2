import { Router } from 'express';
import * as ads from '../controllers/announcements.controller.ts';
import { authenticate } from '../middleware/authenticate.ts';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.ts';
import { registry, bearer, json, errorResponse, validationResponse } from '../openapi.ts';
import { createSchema, updateSchema, idSchema, querySchema, announcementSchema, listSchema } from '../validators/announcements.validator.ts';

const router = Router();
router.get('/', validateQuery(querySchema), ads.list);
router.get('/:id', validateParams(idSchema), ads.getOne);
router.post('/', authenticate, validateBody(createSchema), ads.create);
router.patch('/:id', authenticate, validateParams(idSchema), validateBody(updateSchema), ads.update);
router.delete('/:id', authenticate, validateParams(idSchema), ads.remove);

const unauthorized = errorResponse('Unauthorized');
const forbidden = errorResponse('Access denied');
const missing = errorResponse('Announcement not found');
registry.registerPath({ method: 'get', path: '/announcements', tags: ['Announcements'], summary: 'List, search and sort announcements',
  request: { query: querySchema }, responses: { 200: { description: 'Paginated list', content: json(listSchema) }, 400: validationResponse },
});
registry.registerPath({ method: 'get', path: '/announcements/{id}', tags: ['Announcements'], summary: 'Get announcement',
  request: { params: idSchema }, responses: { 200: { description: 'Announcement', content: json(announcementSchema) }, 400: validationResponse, 404: missing },
});
registry.registerPath({ method: 'post', path: '/announcements', tags: ['Announcements'], summary: 'Create announcement', security: bearer,
  request: { body: { required: true, content: json(createSchema) } }, responses: { 201: { description: 'Created', content: json(announcementSchema) }, 400: validationResponse, 401: unauthorized },
});
registry.registerPath({ method: 'patch', path: '/announcements/{id}', tags: ['Announcements'], summary: 'Update own announcement', security: bearer,
  request: { params: idSchema, body: { required: true, content: json(updateSchema) } }, responses: { 200: { description: 'Updated', content: json(announcementSchema) }, 400: validationResponse, 401: unauthorized, 403: forbidden, 404: missing },
});
registry.registerPath({ method: 'delete', path: '/announcements/{id}', tags: ['Announcements'], summary: 'Delete own announcement', security: bearer,
  request: { params: idSchema }, responses: { 204: { description: 'Deleted' }, 400: validationResponse, 401: unauthorized, 403: forbidden, 404: missing },
});
export default router;
