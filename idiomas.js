document.addEventListener("DOMContentLoaded", function() {
    
    function switchLang(lang) {
        document.documentElement.lang = lang;
        
        // Cambiar textos con data-es / data-en
        document.querySelectorAll('[data-es]').forEach(function (el) { 
            if(el.id !== 'buyer-email'){
                el.innerHTML = el.getAttribute('data-' + lang); 
            }
        });
        
        // Marcar el botón activo
        document.querySelectorAll('.lang-btn').forEach(function (btn) { 
            btn.setAttribute('aria-pressed', btn.getAttribute('data-lang') === lang ? 'true' : 'false'); 
        });
        
        // Ajuste para el placeholder del captcha en gracias.html
        var captchaInput = document.getElementById('captcha-input');
        if(captchaInput) {
            captchaInput.placeholder = lang === 'en' ? 'Your answer' : 'Tu respuesta';
        }
        
        // GUARDAR EN MEMORIA (Con protección para local)
        try { 
            localStorage.setItem('mp_lang', lang); 
        } catch (e) {
            console.log("Aviso: Memoria bloqueada por estar en local, pero el idioma cambia en esta página.");
        }
    }

    // Escuchar los clics
    document.querySelectorAll('.lang-btn').forEach(function (btn) { 
        btn.addEventListener('click', function () { 
            switchLang(btn.getAttribute('data-lang')); 
        }); 
    });

    // AL CARGAR: Leer memoria o detectar navegador
    var savedLang = null; 
    try { 
        savedLang = localStorage.getItem('mp_lang'); 
    } catch (e) {}
    
    switchLang(savedLang || ((navigator.language || 'es').slice(0, 2) === 'en' ? 'en' : 'es'));
});