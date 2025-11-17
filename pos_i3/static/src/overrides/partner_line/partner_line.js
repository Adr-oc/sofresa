/** @odoo-module */

import { PartnerLine } from "@point_of_sale/app/screens/partner_list/partner_line/partner_line";
import { patch } from "@web/core/utils/patch";

patch(PartnerLine.prototype, {
    async clickPartner() {
        await super.clickPartner();
        const paymentScreen = this.env.pos.get_order().get_screen_data('PaymentScreen');
        if (paymentScreen) {
            // First update display with initial partner data
            paymentScreen.updateDisplay(this.props.partner);
            // Then validate NIT which will update display again if needed
            await paymentScreen.validate_nit();
        }
    }
});
