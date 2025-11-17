from odoo import models, fields, api
import logging

class PosOrder(models.Model):
    _inherit = 'pos.order'

    serie_fel = fields.Char(related='account_move.serie_fel', string="Serie Fel", store=True)
    firma_fel = fields.Char(related='account_move.numero_dte_uuid', string="Firma fel", store=True)
    documento_fel = fields.Char(related='account_move.numero_dte_sat', string="Documento fel", store=True)
    date_fel = fields.Char(related='account_move.fh_emision_certificacion', string="Fecha de emision", store=True)
    pdf_fel = fields.Char(related='account_move.enlace_fel_pdf', string="PDF", store=True)
    journal_id = fields.Many2one('account.journal', string='Diario', store=True, readonly=True)
    nombre_fiscal = fields.Char(related='partner_id.nombre_fiscal', string="Nombre Fiscal SAT", store=True)
    nit = fields.Char(related='partner_id.vat', string="NIT", store=True)
    
    # Campo para almacenar errores de FEL
    error_fel = fields.Text(string="Error FEL", help="Error de certificación FEL")
    error_fel_timestamp = fields.Datetime(string="Fecha Error FEL", help="Fecha y hora del error FEL")
    
    @api.depends("account_move", "refunded_order_ids")
    def _compute_pdf(self):
        for record in self:
            if record.account_move:
                record.pdf_fel = record.account_move.pdf_fel
            elif record.refunded_order_ids:
                record.pdf_fel = record.refunded_order_ids.account_move.pdf_fel

    def _notificar_error_fel(self, error_message):
        """
        Método para notificar errores de FEL desde el módulo i3_fel_proxy
        """
        self.ensure_one()
        # Almacenar el error en la orden POS
        self.write({
            'error_fel': error_message,
            'error_fel_timestamp': fields.Datetime.now()
        })
        
        # Registrar en el historial de la orden POS
        bot_odoo = self.env.ref('base.partner_root').id
        self.message_post(
            body=f'Error de certificación FEL: {error_message}', 
            author_id=bot_odoo
        )
        
        logging.warning(f"Error FEL en orden POS {self.name}: {error_message}")

    def _notificar_exito_fel(self, success_message):
        """
        Método para notificar éxito de FEL desde el módulo i3_fel_proxy
        """
        self.ensure_one()
        # Limpiar errores previos si los hay
        self.write({
            'error_fel': False,
            'error_fel_timestamp': False
        })
        
        # Registrar en el historial de la orden POS
        bot_odoo = self.env.ref('base.partner_root').id
        self.message_post(
            body=f'Certificación FEL exitosa: {success_message}', 
            author_id=bot_odoo
        )
        
        logging.warning(f"Éxito FEL en orden POS {self.name}: {success_message}")

    # def sync_from_ui(self, order):
    #     result = super(PosOrder, self).sync_from_ui(order)
    #     result['serie_fel'] = order.serie_fel
    #     return result