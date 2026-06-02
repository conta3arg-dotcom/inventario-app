# Inventario — Sistema de gestión de activos

App web para gestión de inventario con escaneo QR, conectada a Google Sheets.

## Estructura de archivos

```
inventario-app/
├── index.html   ← App completa
├── app.js       ← Lógica y conexión con la API
└── README.md
```

## Deploy en GitHub Pages (paso a paso)

### 1. Crear el repositorio

1. Abrí [github.com](https://github.com) e ingresá con tu cuenta
2. Clic en **New repository** (botón verde)
3. Nombre: `inventario-app` (o el que prefieras)
4. Visibilidad: **Public** (requerido para GitHub Pages gratis)
5. Clic en **Create repository**

### 2. Subir los archivos

**Opción A — desde el navegador (más simple):**
1. En tu repositorio recién creado, clic en **uploading an existing file**
2. Arrastrá los tres archivos: `index.html`, `app.js`, `README.md`
3. Clic en **Commit changes**

**Opción B — con Git:**
```bash
git clone https://github.com/TU_USUARIO/inventario-app.git
cp index.html app.js README.md inventario-app/
cd inventario-app
git add .
git commit -m "Versión inicial"
git push
```

### 3. Activar GitHub Pages

1. En tu repositorio → **Settings** (pestaña superior)
2. Menú izquierdo → **Pages**
3. Source: **Deploy from a branch**
4. Branch: **main** / carpeta: **/ (root)**
5. Clic en **Save**
6. En 1-2 minutos tu app estará en:
   `https://TU_USUARIO.github.io/inventario-app/`

### 4. Configurar la app

1. Abrí la app en el celular
2. Tocá **Config** (ícono abajo a la derecha)
3. Pegá la URL del Apps Script (termina en `/exec`)
4. Guardá
5. Para activar modo editor: tocá **Ingresar PIN de editor** e ingresá el PIN

## Cómo funcionan los QR

Cada QR contiene una URL del tipo:
```
https://TU_USUARIO.github.io/inventario-app/?id=ITEM-0042
```

Al escanear, la app abre directamente la ficha del ítem.

Los QR se generan en masa desde la herramienta de generación (Fase 4).

## Niveles de acceso

| Acción | Sin PIN | Con PIN |
|--------|---------|---------|
| Ver ficha de ítem | ✓ | ✓ |
| Buscar ítems | ✓ | ✓ |
| Ver dashboard | ✓ | ✓ |
| Cambiar estado | ✗ | ✓ |
| Reasignar | ✗ | ✓ |
| Editar datos | ✗ | ✓ |

## Solución de problemas

**"Error de conexión"**: Verificá que la URL del Apps Script esté bien pegada y que la publicación sea "Cualquier usuario".

**La cámara no arranca**: El escáner requiere HTTPS. GitHub Pages lo provee automáticamente. Si probás en local (file://) no va a funcionar la cámara.

**El QR no encuentra el ítem**: Verificá que el ID en el QR coincida exactamente con el campo "ID Ítem" del Sheet.
