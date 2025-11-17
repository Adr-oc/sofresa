# -*- encoding: utf-8 -*-

{
    'name': 'Pos Receipt Bueno',
    'version': '1.0',
    'category': 'Accounting/Localizations/Point of Sale',
    'description': """ Ticker POS personalizado """,
    'license': "OPL-1",
    'author': '',
    'depends': ['point_of_sale', 'i3_fel_proxy'],
    'data': [
        'views/pos_config.xml',
        'views/res_config_settings.xml'
    ],
    'assets': {
        'point_of_sale._assets_pos': [
            'pos_i3/static/src/**/*',
        ],
    },
    'installable': True,
    'auto_install': True,
    'license': 'LGPL-3',
}