/** @odoo-module */

import { patch } from "@web/core/utils/patch";
import { PosStore } from "@point_of_sale/app/store/pos_store";

patch(PosStore.prototype, {
  getReceiptHeaderData(order) {
    const result = super.getReceiptHeaderData(...arguments);

    
    const config = this.config;
    console.log("POS Config:", config.company_partner_id); // Para depuración

    // Agregar datos completos de la empresa para el recibo
    result.street = config.street || '';
    result.street2 = config.street2 || '';
    result.city = config.city || '';
    result.state_id = config.state_id ? config.state_id[1] : '';
    
    
    
    console.log("Street:", result.street); // Para depuración
    console.log("Street2:", result.street2); // Para depuración
    console.log("City:", result.city); // Para depuración
    console.log("State:", result.state_id); // Para depuración
    
    console.log("VAT:", result.vat); // Para depuración
    
    
    
    console.log("Resulting Data:", result); // Para depuración

    return result;
  }
});
