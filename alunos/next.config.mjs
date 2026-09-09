/** @type {import('next').NextConfig} */
const nextConfig = {
  // O app vive sob /alunos no mesmo domínio da landing. Com basePath o
  // Next monta todas as rotas e assets já com esse prefixo, então o
  // rewrite do site principal aponta pra cá sem reescrever caminho.
  basePath: '/alunos',
  reactStrictMode: true,
};

export default nextConfig;
