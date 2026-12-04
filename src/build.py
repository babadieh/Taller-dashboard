#!/usr/bin/env python3
"""Arma index.html a partir de src/. Uso: python3 src/build.py  (desde la raíz del repo)"""
import os
S=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(S)
rd=lambda f:open(os.path.join(S,f),encoding='utf8').read()
css,body,js,logo=rd('app.css'),rd('body.html'),rd('app.js'),rd('logo.txt').strip()
body=body.replace('/*LOGO*/',logo)
html=f'''<!DOCTYPE html>
<html lang="es-CL" translate="no" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="google" content="notranslate">
<title>Ghigliotto · Gestión</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;650;700&family=Inter+Tight:wght@400;500;600&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js"></script>
<meta name="theme-color" content="#0f1012"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Ghigliotto">
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{js}
</script>
</body>
</html>'''
open(os.path.join(R,'index.html'),'w',encoding='utf8').write(html)
print('index.html', len(html), 'bytes')
