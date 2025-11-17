# -*- encoding: utf-8 -*-
from odoo import models, fields, api, _
import logging
import json
import requests
#Configurar en account.journal si requiere de certificación y reglas del juego
class ResPartnerNit(models.Model):
    _inherit = "res.partner"
    
    nombre_fiscal = fields.Char('Nombre Fiscal SAT')
    
    
    
    def obtener_token(self,usuario_proxy,clave_proxy):
        for rec in self:
            url = "https://proxy-fel.i3.gt/api/login"
            payload = {
            'email': usuario_proxy,
            'password': clave_proxy,
            'device': 'odoo'
            }
            respuesta = requests.request("POST", url,  data=payload)
            respuesta_token = respuesta.text 
            respuesta_json = json.loads(respuesta.text)
            mi_token = respuesta_json["datos"]["token"]

        return mi_token
    
    def enviar_data (self, j_enviar_data, mi_token_es):
        jdata = json.dumps(j_enviar_data)
        url = "https://proxy-fel.i3.gt/api/consultar_nit"        
        headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': f"Bearer {mi_token_es}"
        }
        logging.warning(jdata)        
        response = requests.request("POST", url, headers=headers, data=jdata)
        
        return response
    
    def consultar_nit(self):
        for rec in self:
            nit_receptor = rec.vat
            nombre_fiscal = rec.nombre_fiscal
            if not nit_receptor:
                self.message_post(body=f'Numero de NIT no valido')
                return False
            
            #obtener las facturas emitidas
            facturas_emitidas = self.env['account.move'].search([('partner_id', '=', rec.id),('state', '=', 'posted')], order="write_date")

            #si no hay facturas emitidas o el nombre fiscal no ha sido actualizado, entonces se consulta el nit
            if not facturas_emitidas or not nombre_fiscal:
                return rec.consulta_proxy_nit()
            
            ultima_factura = max(facturas_emitidas, key=lambda factura: factura.id)
            logging.warning(f'ultima_factura.write_date: {ultima_factura.write_date}')
            logging.warning(f'rec.write_date: {rec.write_date}')
            if rec.write_date < ultima_factura.write_date: #comparamos la fecha de la ultima factura con la ultima actualizacion del cliente
                self.message_post(body=f'Consulta del NIT {nit_receptor}')
                return True
            else:
                return rec.consulta_proxy_nit()

        self.message_post(body=f'No se pudo consultar el NIT del cliente porfavor contacte al soporte')
        return False
                                

    def consulta_proxy_nit(self):
        for rec in self:
            nit_receptor = rec.vat
            if nit_receptor:           
                nit_emisor = rec.env.company.vat
                if not nit_emisor:
                    nit_emisor = 'DEMO'
                es_pruebas_fel = rec.env.company.es_pruebas_fel
                if es_pruebas_fel:
                    es_pruebas_fel = 1
                else:
                    es_pruebas_fel = 0                
                usuario_proxy = rec.env.company.usuario_proxy
                clave_proxy = rec.env.company.clave_proxy
                if not usuario_proxy or not clave_proxy:
                    usuario_proxy = 'i3@i3.gt'
                    clave_proxy = 'i3@2023'                                      
                mi_token = self.obtener_token(usuario_proxy,clave_proxy)
                j_enviar_data = {
                        "nit_receptor": nit_receptor,
                        "nit_emisor": nit_emisor,
                        "es_pruebas": es_pruebas_fel
                    }                
                jdata_recibida = self.enviar_data(j_enviar_data,mi_token)
                logging.warning(jdata_recibida.status_code)
                if jdata_recibida.status_code == 200:        
                    res_json = json.loads(jdata_recibida.text)
                    mensaje = res_json.get('mensaje')
                    if mensaje == 'Consulta exitosa':
                        nombre_fiscal = res_json.get("datos", {}).get("fmt_nombre")
                        rec.nombre_fiscal = nombre_fiscal
                        rec.name = nombre_fiscal
                        self.message_post(body=f'Consulta del NIT {nit_receptor}')
                        return True
                    else:                        
                        self.message_post(body=f'No se pudo consultar el NIT del cliente por: {mensaje}')
                        return False
                else:
                    self.message_post(body=f'No se pudo consultar el NIT del cliente por: {mensaje}')
                    return False
        return False
                
                
        
            
        
       