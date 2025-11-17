# -*- coding: utf-8 -*-

from odoo import api, fields, models


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    journal_id_nota_credito = fields.Many2one(
        'account.journal',
        readonly=False,
        string='Journal for Credit Note',
        check_company=True,
        domain="[('company_id', '=', company_id), ('type', '=', 'sale')]",
        config_parameter='journal_id_nota_credito')

    def set_values(self):
        ICP = self.env['ir.config_parameter']
        super(ResConfigSettings, self).set_values()
        ICP.set_param('journal_id_nota_credito', self.journal_id_nota_credito.id)
        super().set_values()