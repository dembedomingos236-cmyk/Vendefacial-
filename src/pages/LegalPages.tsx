import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import type { AppRoute } from '../types';

interface LegalPagesProps {
  mode: 'privacy' | 'terms';
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}

export const LegalPages: React.FC<LegalPagesProps> = ({ mode, onBack, onNavigate }) => {
  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <BrandLogo />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-6 text-sm text-slate-700 leading-relaxed">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'privacy' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600'
              }`}
            >
              Política de Privacidade
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'terms' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600'
              }`}
            >
              Termos de Utilização
            </button>
          </div>

          {mode === 'privacy' ? (
            <>
              <h1 className="font-display text-2xl font-bold text-slate-900">Política de Privacidade — VENDEFÁCIL AI</h1>
              <p>
                <strong>1. Isolamento dos Dados Comerciais:</strong> Os registos de vendas, preços de compra, margens,
                despesas e lista de clientes são estritamente isolados por utilizador proprietário (`ownerId`) através das
                Regras de Segurança do Cloud Firestore. Nenhum comerciante tem acesso aos dados privados de outro
                comerciante.
              </p>
              <p>
                <strong>2. Proteção de Contactos de Clientes (CRM):</strong> Os contactos telefónicos e emails de clientes
                registados no módulo CRM permanecem privados para o comerciante titular. O botão de contacto via WhatsApp
                requer registo explícito de consentimento do cliente.
              </p>
              <p>
                <strong>3. Lojas Públicas:</strong> Apenas os campos públicos configurados pelo comerciante na secção
                "Minha Loja Online" (nome da loja, descrição, WhatsApp comercial, localização e preço de venda dos artigos
                publicados) ficam visíveis para compradores.
              </p>
              <p>
                <strong>4. Inteligência Artificial (Google Gemini):</strong> As chamadas à IA ocorrem exclusivamente no
                servidor seguro. Apenas o resumo autorizado do negócio selecionado é enviado no contexto da pergunta.
              </p>
              <p>
                <strong>5. Exportação e Eliminação de Conta:</strong> Pode exportar os seus dados ou solicitar a eliminação
                da conta diretamente em Definições &amp; Privacidade.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold text-slate-900">Termos de Utilização — VENDEFÁCIL AI</h1>
              <p>
                <strong>1. Âmbito do Serviço:</strong> O VENDEFÁCIL AI fornece ferramentas digitais de gestão comercial,
                registo de vendas, inventário, lojas online e assistência baseada em IA para comerciantes em Angola,
                África e mercado internacional.
              </p>
              <p>
                <strong>2. Sugestões de IA sem Garantia Financeira:</strong> As análises, preços sugeridos e textos
                produzidos pelo Assistente VENDEFÁCIL e pelo Estúdio de Publicidade AI são ferramentas de apoio à decisão
                e não constituem garantia de lucro, retorno financeiro ou aconselhamento contabilístico oficial.
              </p>
              <p>
                <strong>3. Pagamentos e Subscrições:</strong> Os pagamentos manuais submetidos permanecem no estado
                pendente até validação administrativa pela equipa financeira. Submissões fraudulentas ou comprovativos
                adulterados podem resultar na suspensão da conta.
              </p>
              <p>
                <strong>4. Denúncias e Moderação:</strong> Lojas ou conteúdos denunciados por fraude ou violação legal são
                analisados pela equipa de suporte e podem ser desativados.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
