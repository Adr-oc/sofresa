/** @odoo-module */

import { patch } from "@web/core/utils/patch";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { onMounted, onWillUnmount } from "@odoo/owl";
import { orm } from "@web/core/orm_service";
import { Dialog } from "@web/core/dialog/dialog";

patch(PaymentScreen.prototype, {
    setup() {
        super.setup();
        this.notification = useService("notification");
        this.dialogService = useService("dialog");
        this.orm = useService("orm");
        this.nitSpan = null;
        this.secondIcon = null;
        this.felCheckInterval = null;

        onMounted(async () => {
            this.currentOrder.set_to_invoice(true);
            const partnerNameSpan = document.querySelector('.partner-name');
            if (partnerNameSpan) {
                this.nitSpan = document.createElement('span');
                const br = document.createElement('br');
                const icon = document.createElement('i');
                const secondIcon = document.createElement('i');
                icon.className = 'fa fa-sticky-note me-2';
                icon.setAttribute('role', 'img');
                icon.setAttribute('title', 'NIT');
                this.secondIcon = secondIcon;
                this.secondIcon.className = 'fa fa-check-circle-o me-2';
                this.secondIcon.setAttribute('role', 'img');
                this.secondIcon.setAttribute('title', 'Validated');

                // Initial NIT display
                let partner = this.currentOrder.get_partner();
                if (partner) {
                    this.updateDisplay(partner);
                    this.validate_nit();
                }
                partnerNameSpan.insertAdjacentElement('afterend', this.nitSpan);
                this.nitSpan.insertAdjacentElement('beforebegin', icon);
                icon.insertAdjacentElement('beforebegin', br);
                this.nitSpan.insertAdjacentElement('afterend', secondIcon);
            }
        });

        onWillUnmount(() => {
            // Limpiar el intervalo de verificación FEL cuando se desmonte el componente
            if (this.felCheckInterval) {
                clearInterval(this.felCheckInterval);
                this.felCheckInterval = null;
            }
        });
    },

    async validate_nit() {
        const updateIcon = (isValid) => {
            this.secondIcon.className = `fa fa-${isValid ? 'check' : 'times'}-circle-o me-2`;
            this.secondIcon.style.color = isValid ? '#cafadd' : '#facad0';
        };

        const showNotification = (message, type) => {
            this.notification.add(_t(message), { type });
        };

        const partner = this.currentOrder.get_partner();
        if (!partner?.vat) {
            showNotification('Error al validar el NIT', 'danger');
            updateIcon(false);
            const updatedPartner = await this.orm.call(
                "res.partner",
                "search_read",
                [[['id', '=', partner.id]]],
                { fields: ['name', 'vat'] }
            );

            if (updatedPartner && updatedPartner.length > 0) {
                this.updateDisplay(updatedPartner[0]);
            }
            return;
        }

        try {
            const result = await this.orm.call(
                "res.partner",
                "consultar_nit",
                [partner.id]
            );

            if (result) {
                showNotification('El NIT se validó correctamente', 'success');
                updateIcon(true);
            } else {
                showNotification('Error al validar el NIT', 'danger');
                updateIcon(false);
            }

            // Always fetch updated partner data after validation attempt
            const updatedPartner = await this.orm.call(
                "res.partner",
                "search_read",
                [[['id', '=', partner.id]]],
                { fields: ['name', 'vat'] }
            );

            if (updatedPartner && updatedPartner.length > 0) {
                this.updateDisplay(updatedPartner[0]);
            }
        } catch (error) {
            showNotification('Error al validar el NIT', 'danger');
            updateIcon(false);
        }
    },

    updateDisplay(partner) {
        const partnerNameSpan = document.querySelector('.partner-name');
        if (partnerNameSpan && partner) {
            // Update NIT display
            const vat = partner.vat;
            this.nitSpan.textContent = 'NIT: ' + (vat && vat !== '' ? vat : 'C/F');
            this.nitSpan.style.marginRight = '0.5rem';


            partnerNameSpan.textContent = partner.name;

        }
    },

    async selectPartner(partner) {
        const res = await super.selectPartner(partner);
        await this.validate_nit();
        this.updateDisplay(partner);
        return res;
    },

    shouldDownloadInvoice() {
        return false;
    },
    async _postPushOrderResolve(order, order_server_ids) {
        const [savedOrder] = await this.orm.searchRead(
            "pos.order",
            [["id", "in", order_server_ids]],
            [
                "firma_fel",
                "serie_fel",
                "documento_fel",
                "date_fel",
                "nombre_fiscal",
                "nit",
                "error_fel",
                "error_fel_timestamp",
            ],
        );

        order.fel = {
            firma_fel: '',
            serie_fel: '',
            documento_fel: '',
            date_fel: '',
            nombre_fiscal: '',
            nit: '',
        }

        if (savedOrder) {
            order.fel.firma_fel = savedOrder.firma_fel;
            order.fel.serie_fel = savedOrder.serie_fel;
            order.fel.documento_fel = savedOrder.documento_fel;
            order.fel.date_fel = savedOrder.date_fel;
            order.fel.nombre_fiscal = savedOrder.nombre_fiscal;
            order.fel.nit = savedOrder.nit;
            
            // Verificar si hay errores de FEL y mostrarlos como notificación
            if (savedOrder.error_fel) {
                this.notification.add(_t("Error de certificación FEL: ") + savedOrder.error_fel, {
                    type: "danger",
                    sticky: true, // Hacer que la notificación persista hasta que el usuario la cierre
                });
            } else if (savedOrder.firma_fel && savedOrder.serie_fel) {
                // Mostrar notificación de éxito si la factura fue certificada correctamente
                this.notification.add(_t("Factura certificada exitosamente. Serie: ") + savedOrder.serie_fel + _t(" - UUID: ") + savedOrder.firma_fel, {
                    type: "success",
                });
            } else if (order.is_to_invoice() && !savedOrder.error_fel) {
                // Si la orden se va a facturar pero aún no hay respuesta de FEL, verificar periódicamente
                this._startFelStatusCheck(order_server_ids[0]);
            }
        }
        return super._postPushOrderResolve(...arguments);
    },

    toggleIsToInvoice() {
        const order = this.currentOrder;
        // verificar si el monto es negativo para generar una Nota de Credito
        if (order.get_total_with_tax() < 0 && order.is_to_invoice()) {
            this.dialogService.add(ConfirmationDialog, {
                body: _t("Esta seguro que no desea generar una Nota de Credito?"),
                confirmClass: "btn-primary",
                confirmLabel: _t("Confirmar"),
                confirm: () => {
                    this.notification.add(_t("No se generara la Nota de Credito"), {
                        type: "warning",
                    });
                    super.toggleIsToInvoice(...arguments);
                },
                cancelLabel: _t("Cancelar"),
                cancel: () => { },
            });
        }
        // verificar si el monto es positivo para generar una factura 
        else if (order.get_total_with_tax() > 0 && order.is_to_invoice()) {
            this.dialogService.add(ConfirmationDialog, {
                body: _t("Esta seguro que no desea generar una factura para este pedido?"),
                confirmClass: "btn-primary",
                confirmLabel: _t("Confirmar"),
                confirm: () => {
                    this.notification.add(_t("No se generara la factura"), {
                        type: "warning",
                    });
                    super.toggleIsToInvoice(...arguments);
                },
                cancelLabel: _t("Cancelar"),
                cancel: () => { },
            });
        } else {
            if (order.get_total_with_tax() < 0) {
                this.notification.add(_t("Se generara la Nota de Credito"), {
                    type: "success",
                });
            } else {
                this.notification.add(_t("Se generara la factura"), {
                    type: "success",
                });
            }
            super.toggleIsToInvoice(...arguments);
        }
    },

    _startFelStatusCheck(orderId) {
        // Limpiar cualquier verificación anterior
        if (this.felCheckInterval) {
            clearInterval(this.felCheckInterval);
        }
        
        let checkCount = 0;
        const maxChecks = 10; // Verificar máximo 10 veces (30 segundos)
        
        this.felCheckInterval = setInterval(async () => {
            checkCount++;
            
            try {
                const [orderData] = await this.orm.searchRead(
                    "pos.order",
                    [["id", "=", orderId]],
                    [
                        "firma_fel",
                        "serie_fel",
                        "error_fel",
                        "error_fel_timestamp",
                    ],
                );
                
                if (orderData) {
                    if (orderData.error_fel) {
                        // Error encontrado
                        this.notification.add(_t("Error de certificación FEL: ") + orderData.error_fel, {
                            type: "danger",
                            sticky: true,
                        });
                        clearInterval(this.felCheckInterval);
                        this.felCheckInterval = null;
                    } else if (orderData.firma_fel && orderData.serie_fel) {
                        // Certificación exitosa
                        this.notification.add(_t("Factura certificada exitosamente. Serie: ") + orderData.serie_fel + _t(" - UUID: ") + orderData.firma_fel, {
                            type: "success",
                        });
                        clearInterval(this.felCheckInterval);
                        this.felCheckInterval = null;
                    }
                }
                
                // Si hemos alcanzado el máximo de verificaciones, detener
                if (checkCount >= maxChecks) {
                    clearInterval(this.felCheckInterval);
                    this.felCheckInterval = null;
                }
            } catch (error) {
                console.error("Error verificando estado FEL:", error);
                clearInterval(this.felCheckInterval);
                this.felCheckInterval = null;
            }
        }, 3000); // Verificar cada 3 segundos
    },
});