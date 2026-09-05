const fs=require('fs');const p='index.html';let s=fs.readFileSync(p,'utf8');
let ok=[],fail=[];
function rep(a,b,t){ if(!s.includes(a)){fail.push(t);return;} s=s.replace(a,b); ok.push(t); }

// §4 — um CTA textual só, todo primário aponta pra #aula com data-origem.
rep(`        <a href="#aula" class="btn btn-primary">
          Quero minha aula grátis <span class="arrow"></span>
        </a>
        <a href="#metodologia" class="btn btn-secondary">
          Como é a primeira aula
        </a>`,
`        <a href="#aula" class="btn btn-primary" data-origem="hero">
          Quero minha aula grátis <span class="arrow"></span>
        </a>
        <a href="#primeira-aula" class="btn btn-secondary">
          Como é a primeira aula
        </a>`, 'hero-ctas');

// Micro-prova do hero (§5.1). O número fica em PROOF_NUMBERS, dono confirma.
rep(`      </div>
    </div>
    <div class="hero-logo" aria-label="Logo Imperial Jiu Jitsu">`,
`      </div>
      <p class="hero-proof" id="heroProof"></p>
    </div>
    <div class="hero-logo" aria-label="Logo Imperial Jiu Jitsu">`, 'hero-proof');

rep(`      <a href="#aula" class="btn btn-primary">Quero experimentar <span class="arrow"></span></a>`,
`      <a href="#aula" class="btn btn-primary" data-origem="metodologia">Quero minha aula grátis <span class="arrow"></span></a>`, 'cta-metodologia');

// Instagram: primário primeiro no DOM, secundário depois (§5.5).
rep(`      <a href="https://www.instagram.com/imperialjiujitsu/" target="_blank" rel="noopener" class="btn btn-primary">
        Seguir @imperialjiujitsu <span class="arrow"></span>
      </a>`,
`      <a href="#aula" class="btn btn-primary" data-origem="alunos">
        Quero minha aula grátis <span class="arrow"></span>
      </a>
      <a href="https://www.instagram.com/imperialjiujitsu/" target="_blank" rel="noopener" class="btn btn-secondary">
        Seguir @imperialjiujitsu
      </a>`, 'cta-alunos');

// O botão do reel em destaque é secundário — sai do Instagram como primário.
rep(`        <a href="https://www.instagram.com/reel/DaA2DAzR9ZH/" target="_blank" rel="noopener" class="btn btn-primary">`,
`        <a href="https://www.instagram.com/reel/DaA2DAzR9ZH/" target="_blank" rel="noopener" class="btn btn-secondary">`, 'reel-secundario');

// Maps é logística, não conversão.
rep(`rel="noopener" class="btn btn-primary" style="align-self: flex-start;">`,
`rel="noopener" class="btn btn-secondary" style="align-self: flex-start;">`, 'maps-secundario');

rep(`        <a href="#aula" class="btn btn-primary" data-mclose>`,
`        <a href="#aula" class="btn btn-primary" data-mclose data-origem="metodologia-modal">`, 'modal-origem');

// Nav e footer seguem a ordem do funil (§3).
rep(`      <a href="#metodologia">Metodologia</a>
      <a href="#horarios">Horários</a>
      <a href="#localizacao">Onde Estamos</a>
      <a href="#instagram">Instagram</a>
      <a href="#aula" class="nav-cta">Aula Grátis</a>`,
`      <a href="#pra-quem">Pra quem é</a>
      <a href="#metodologia">Método</a>
      <a href="#alunos">Alunos</a>
      <a href="#horarios">Horários</a>
      <a href="#planos">Planos</a>
      <a href="#aula" class="nav-cta" data-origem="nav">Aula Grátis</a>`, 'nav');

fs.writeFileSync(p,s);
console.log('aplicado: '+ok.join(', '));
if(fail.length) console.log('FALHOU: '+fail.join(', '));
