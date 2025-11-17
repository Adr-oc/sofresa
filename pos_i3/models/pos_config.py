from odoo import fields, models

class PosConfig(models.Model):
    _inherit = 'pos.config'
    
    receipt_logo = fields.Binary(string='Logo del Ticket', attachment=True,
                                help='Logo específico para este punto de venta')
    street2 = fields.Char(related='invoice_journal_id.direccion.street2', string="Dirección 2")
    street = fields.Char(related='invoice_journal_id.direccion.street', string="Dirección 1")
    city = fields.Char(related='invoice_journal_id.direccion.city', string="Ciudad")
    state_id = fields.Many2one(related='invoice_journal_id.direccion.state_id', string="Departamento")
    
    
    