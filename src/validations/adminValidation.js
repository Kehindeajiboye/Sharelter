const Joi = require('joi');

const reportFormSchema = Joi.object({
    report_action: Joi.string().required().messages({
        'string.base': 'Report action must be a string',
        'string.empty': 'Report action is required',
        'any.required': 'Report action is required'
    })
});


module.exports = {
    reportFormSchema
};