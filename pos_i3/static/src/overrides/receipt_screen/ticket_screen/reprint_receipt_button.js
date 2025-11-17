/** @odoo-module */

import { patch } from "@web/core/utils/patch";
import { useService } from "@web/core/utils/hooks";
import { ReprintReceiptButton } from "@point_of_sale/app/screens/ticket_screen/reprint_receipt_button/reprint_receipt_button";

patch(ReprintReceiptButton.prototype, {
    setup() {
        super.setup(...arguments);
        this.orm = useService("orm");
    },
    async click() {        
        if (!this.props.order) {
            return;
        }
        
        const [savedOrder] = await this.orm.searchRead(
            "pos.order",
            [["id", "in", [this.props.order.server_id]]],
            [
                "firma_fel",
                "serie_fel",
                "documento_fel",
                "date_fel",
                "nombre_fiscal",
                "nit",
            ],
        );

        this.props.order.fel = {
            firma_fel: '',
            serie_fel: '',
            documento_fel: '',
            date_fel: '',
            nombre_fiscal: '',
            nit: '',
        }

        if (savedOrder) {
            this.props.order.fel.firma_fel = savedOrder.firma_fel;
            this.props.order.fel.serie_fel = savedOrder.serie_fel;
            this.props.order.fel.documento_fel = savedOrder.documento_fel;
            this.props.order.fel.date_fel = savedOrder.date_fel;
            this.props.order.fel.nombre_fiscal = savedOrder.nombre_fiscal;
            this.props.order.fel.nit = savedOrder.nit;
        }
        return super.click(...arguments);
    },
});
