import type { LocalizedDoc } from '../types'

/* POLITIQUE DE CONFIDENTIALITÉ — transcription fidèle de
   legal-source/confidentialite/FR/…docx (v3.1). Remplace l'ancien contenu
   placeholder de src/app/confidentialite/page.tsx.
   PT : transcription fidèle de legal-source/confidentialite/PT/…docx (clé `pt`
   ci-dessous). Normalisations source→gabarit FR : §1 et §4, paragraphes sortis
   des listes pour coller au FR.
   EN : transcription fidèle de legal-source/confidentialite/EN/PRIVACY POLICY —
   BELLAJOUR.docx (clé `en` ci-dessous ; mêmes normalisations §1/§4).

   01/09/2026 — ÉCART ASSUMÉ AVEC LES .docx : ajout de la mesure d'audience
   Vercel Web Analytics (ligne « Vercel » du tableau §9 et paragraphe final du
   §8.1), dans les trois langues, sur accord explicite de Mathias. Le code est
   la source de vérité ; les .docx ont désormais une version de retard sur ce
   point. Le numéro de version (3.1) n'a PAS été bougé : il sert de preuve
   d'acceptation, sa bascule se décide avec la refonte des CGV — voir
   docs/produit/LOT-JURIDIQUE.md.

   01/12/2026 — VERSION 3.2, ÉCART ASSUMÉ AVEC LES .docx (T-203, accord de
   Mathias requis avant fusion) : le texte dit ce que fait le code. Retirés :
   reconnaissance des visages (AWS Rekognition), couverture générée (Fal.ai),
   pixel Meta et bandeau. Ajoutés : compte client, métadonnées des photos,
   Geoapify, Google, OpenAI pour l'analyse des photos, durées réelles (photos
   90 j après livraison, fichier terminé 10 ans, dossier jamais commandé,
   Édition collective 30 j). Les trois langues bougent ensemble. */

export const CONFIDENTIALITE: LocalizedDoc = {
  fr: {
    title: `Politique de confidentialité`,
    lastUpdated: `Version 3.2 — En vigueur le 01/12/2026`,
    intro: [
      `MISTÉRIO HERMÉTICO, LDA · NIPC 519443284`,
      `Traduction française à titre informatif. La version juridiquement prévalente est le texte portugais ; en cas de divergence, ce dernier prime. Cette politique complète les Conditions Générales de Vente, auxquelles elle est liée (RGPD, art. 13 et 14).`,
    ],
    sections: [
      {
        heading: `1. Qui est responsable de vos données`,
        blocks: [
          { kind: 'p', value: `Le responsable du traitement est MISTÉRIO HERMÉTICO, LDA (marque Bellajour), NIPC 519443284, dont le siège est situé Beco de Santa Helena, 21A, 2.º, 1100-117 Lisbonne, Portugal.` },
          { kind: 'p', value: `Bellajour est responsable de traitement pour l'ensemble de ses opérations, y compris le traitement des photos que vous nous transmettez pour produire votre album : c'est Bellajour qui décide des finalités et des moyens. Bellajour n'est pas le sous-traitant du client.` },
          { kind: 'p', value: `Contact en matière de protection des données : contact@bellajour.com.` },
          { kind: 'p', value: `Délégué à la protection des données (DPO) : la désignation d'un DPO n'est pas obligatoire au lancement (pas de traitement à grande échelle au sens de l'article 37 du RGPD). Toute demande relative à vos données est traitée via contact@bellajour.com.` },
        ],
      },
      {
        heading: `2. Vos responsabilités sur le contenu que vous nous confiez`,
        blocks: [
          { kind: 'p', value: `Lorsque vous téléversez des photos, vous garantissez disposer de tous les droits nécessaires : droit à l'image des personnes figurant sur les clichés, autorité parentale ou autorisations pour les mineurs photographiés, et droits de propriété intellectuelle. Pour un usage purement personnel, vos photos relèvent en principe de l'exemption domestique (art. 2.2.c RGPD) ; mais dès leur transmission à Bellajour pour production, c'est Bellajour qui traite la donnée et en répond.` },
        ],
      },
      {
        heading: `3. Quelles données, pour quelles finalités, sur quelle base légale`,
        blocks: [
          { kind: 'table', columns: [`Catégorie de données`, `Finalité`, `Base légale (RGPD)`], rows: [
            [`Nom, e-mail, adresse postale`, `Commande, livraison, facturation, SAV`, `Exécution du contrat (art. 6.1.b)`],
            [`Compte client (e-mail, mot de passe chiffré ou connexion Google)`, `Accès facultatif à vos numéros depuis un espace personnel`, `Exécution du contrat (6.1.b)`],
            [`Données de paiement (via Stripe)`, `Traitement du paiement, prévention de la fraude`, `Exécution du contrat / obligation légale (6.1.b / 6.1.c)`],
            [`Photos et contenus téléversés`, `Production de l'album selon vos spécifications (tri, sélection, composition, couverture, fichier HD)`, `Exécution du contrat (6.1.b)`],
            [`Informations contenues dans vos photos (date, appareil, coordonnées GPS)`, `Classer les photos dans l'ordre du voyage ou de l'événement et nommer les lieux`, `Exécution du contrat (6.1.b)`],
            [`Historique de commandes`, `Compte client, SAV, garanties légales`, `Exécution du contrat / obligation légale`],
            [`Données de facturation (nom, adresse, NIF si fourni, montant)`, `Émission des factures certifiées`, `Obligation légale (6.1.c)`],
            [`Preuves de commande et de validation (version des CGV acceptée et horodatage de l'acceptation, horodatage du téléversement, horodatage et version de la validation de la maquette, identifiant de transaction Stripe)`, `Preuve du consentement, gestion des litiges et obligations comptables`, `Obligation légale (6.1.c) et intérêt légitime (6.1.f)`],
            [`Logs de connexion, adresse IP`, `Sécurité technique, prévention des fraudes`, `Intérêt légitime (6.1.f)`],
            [`E-mail (newsletter)`, `Prospection commerciale`, `Consentement (case dédiée) — ou soft opt-in pour un client existant (voir §8)`],
            [`Données de session (panier)`, `Fonctionnement du site`, `Nécessité technique`],
          ] },
        ],
      },
      {
        heading: `4. Le traitement automatisé de vos photos (transparence)`,
        blocks: [
          { kind: 'p', value: `Pour composer votre album, vos photos font l'objet d'une analyse automatisée : tri, scoring de qualité, sélection et mise en page. Des copies réduites de vos photos peuvent être analysées par un service d'intelligence artificielle (OpenAI, voir §9) pour décrire ce qu'elles montrent (scène, moment, nombre de personnes) et aider l'atelier à les ordonner. La couverture est toujours composée à partir de l'une de vos photos : aucune image n'est générée.` },
          { kind: 'p', value: `La base légale est l'exécution du contrat (art. 6.1.b).` },
          { kind: 'p', value: `Cette composition ne produit pas d'effet juridique ni d'effet significatif sur vous au sens de l'art. 22 RGPD : un contrôle humain intervient et vous validez la maquette finale.` },
          { kind: 'p', value: `Conformité AI Act (Règl. (UE) 2024/1689) : le moteur n'est pas un système à haut risque et ne procède à aucune identification ni catégorisation biométrique.` },
          { kind: 'p', value: `Pas de réutilisation de vos photos à d'autres fins (marketing, entraînement d'IA, portfolio) sans votre consentement séparé, explicite et spécifique.` },
        ],
      },
      {
        heading: `5. Pas de reconnaissance des visages`,
        blocks: [
          { kind: 'p', value: `Bellajour ne pratique aucune reconnaissance faciale : aucune empreinte de visage n'est calculée, aucune personne n'est identifiée et aucune donnée biométrique au sens de l'article 9 du RGPD n'est traitée. L'analyse décrite au §4 peut compter les personnes présentes sur une photo, sans jamais les reconnaître d'une photo à l'autre.` },
          { kind: 'p', value: `Si une telle fonction devait un jour être proposée, elle ferait l'objet d'une information préalable et d'un consentement explicite, séparé et facultatif.` },
        ],
      },
      {
        heading: `6. Photos potentiellement « révélatrices » et photos d'enfants`,
        blocks: [
          { kind: 'p', value: `6.1 Une photo peut révéler indirectement une origine, des convictions, un état de santé ou une orientation. Bellajour traite ces contenus sur la base de l'exécution du contrat (art. 6.1.b), sans en exploiter ni en déduire aucun attribut sensible, et applique des mesures de minimisation et d'accès restreint renforcées.` },
          { kind: 'p', value: `6.2 Pour les photos d'enfants fournies par un adulte : le client garantit disposer de l'autorité parentale ou des autorisations nécessaires ; Bellajour applique des mesures de sécurité et des durées de conservation renforcées (§7).` },
          { kind: 'p', value: `6.3 Mineurs. Le service n'est pas destiné aux personnes de moins de 18 ans ; aucun compte ni commande n'est ouvert à un mineur (CGV, art. 2).` },
        ],
      },
      {
        heading: `7. Combien de temps nous conservons vos données`,
        blocks: [
          { kind: 'p', value: `Les durées ci-dessous distinguent les obligations légales portugaises des choix de conservation documentés par Bellajour (RGPD, art. 5.1.e).` },
          { kind: 'table', columns: [`Donnée`, `Conservation`], rows: [
            [`Photos téléversées`, `Supprimées 90 jours après la livraison`],
            [`Fichier du magazine terminé (impression et version numérique)`, `10 ans après la livraison, pour la réimpression au titre des garanties et pour votre téléchargement ; jamais réutilisé sans votre accord`],
            [`Dossier jamais commandé`, `Photos et données personnelles supprimées 90 jours après le dépôt ou la dernière activité, après un e-mail de préavis 7 jours avant (CGV, art. 4 bis.2)`],
            [`Photos d'une Édition collective`, `Supprimées 30 jours après la livraison de l'édition`],
            [`Compte client`, `Suppression 3 ans après le dernier achat ou contact`],
            [`Commandes, factures et preuves de validation`, `10 ans — obligation comptable et fiscale portugaise (Código Comercial, art. 40 ; CIVA / SAF-T)`],
            [`Données marketing (prospects)`, `3 ans après le dernier contact, ou jusqu'au retrait du consentement`],
            [`Logs techniques`, `12 mois`],
          ] },
        ],
      },
      {
        heading: `8. Cookies et communications marketing`,
        blocks: [
          { kind: 'p', value: `8.1 Cookies (directive ePrivacy ; Lei 41/2004). Le site utilise :` },
          { kind: 'list', items: [
            `des cookies strictement nécessaires (session de connexion à votre compte, sécurité) : pas de consentement requis, mais déclarés ;`,
            `aucun cookie publicitaire ni de mesure : ni pixel Meta, ni outil de suivi tiers.`,
          ] },
          { kind: 'p', value: `C'est pourquoi le site n'affiche pas de bandeau de consentement. Si un cookie soumis à consentement devait être ajouté, un bandeau permettant d'accepter ou de refuser avec la même facilité serait mis en place avant son activation.` },
          { kind: 'p', value: `Mesure d'audience sans cookie (Vercel Web Analytics). Le site mesure sa fréquentation via Vercel Web Analytics, qui ne dépose aucun cookie et n'utilise aucun identifiant persistant. Les données collectées sont : la page consultée — les identifiants secrets figurant dans certains de nos liens (accès à votre commande, reprise d'un dépôt) sont retirés de l'adresse avant tout envoi —, le site ou le lien d'où vous venez (référent), le pays et la ville, le type d'appareil, le navigateur et le système d'exploitation. Ces données ne sont pas revendues et ne sont pas recoupées avec celles d'autres sites : aucun identifiant ne permet de vous suivre d'un site à l'autre. Vercel intervient ici comme sous-traitant (§9).` },
          { kind: 'p', value: `8.2 Aucun partage publicitaire. Bellajour ne transmet aucune donnée de navigation à une régie publicitaire.` },
          { kind: 'p', value: `8.3 Newsletter. L'inscription à la newsletter (gérée via Brevo) repose sur une case de consentement dédiée, non pré-cochée ; pour un client existant, un soft opt-in est possible (Lei 41/2004, art. 13.º, n.º 2). Chaque message comporte un lien de désinscription simple.` },
        ],
      },
      {
        heading: `9. À qui vos données sont transmises (sous-traitants et transferts)`,
        blocks: [
          { kind: 'p', value: `Chaque sous-traitant est lié par un contrat conforme à l'art. 28 RGPD (DPA).` },
          { kind: 'table', columns: [`Sous-traitant`, `Rôle`, `Localisation`, `Transfert hors UE`], rows: [
            [`Stripe`, `Paiement (certifié PCI-DSS)`, `UE / États-Unis`, `Oui — DPF / CCT`],
            [`InvoiceXpress`, `Facturation certifiée`, `UE (Portugal)`, `Non`],
            [`Supabase`, `Base de données, comptes clients, registres de preuve`, `Union européenne`, `Non`],
            [`Cloudflare R2`, `Stockage des photos et du fichier HD`, `UE (restriction de juridiction UE) ; Cloudflare, Inc. établie aux États-Unis`, `Encadré DPF / CCT par précaution`],
            [`Vercel`, `Hébergement du site et mesure d'audience (Vercel Web Analytics)`, `États-Unis`, `Oui — DPF / CCT`],
            [`Brevo`, `E-mails transactionnels et newsletter`, `UE (France)`, `Non`],
            [`Imprimeur / sous-traitant de production`, `Production physique des albums`, `Union européenne`, `Non`],
            [`OpenAI`, `Analyse automatisée de copies réduites de vos photos (§4) ; OpenAI ne les utilise pas pour entraîner ses modèles`, `États-Unis`, `Oui — DPF / CCT`],
            [`Geoapify`, `Nom des lieux à partir des coordonnées GPS de vos photos, et vérification de l'adresse de livraison`, `Union européenne (Allemagne)`, `Non`],
            [`Google`, `Connexion à votre compte avec Google, si vous choisissez cette option`, `Irlande / États-Unis`, `Oui — DPF`],
          ] },
          { kind: 'p', value: `Transferts hors UE. Les transferts vers les États-Unis (Stripe, Vercel, OpenAI, Google, et le cas échéant Cloudflare) sont couverts par la décision d'adéquation EU-US Data Privacy Framework (DPF) lorsque le prestataire est certifié et, à défaut ou en complément, par les Clauses Contractuelles Types (CCT) de la Commission européenne.` },
          { kind: 'p', value: `Bellajour ne vend pas vos données.` },
        ],
      },
      {
        heading: `10. Sécurité (art. 32 RGPD)`,
        blocks: [
          { kind: 'p', value: `Chiffrement en transit et au repos, accès restreint aux photos et aux contenus, authentification forte interne, politique d'habilitation des accès, journalisation des accès et procédure de notification des violations de données (CNPD sous 72 heures ; personnes concernées en cas de risque élevé).` },
        ],
      },
      {
        heading: `11. Vos droits`,
        blocks: [
          { kind: 'p', value: `Vous disposez des droits d'accès, rectification, effacement, limitation, opposition (immédiate pour le marketing direct), portabilité et retrait du consentement à tout moment (notamment pour la newsletter).` },
          { kind: 'p', value: `Exercice : contact@bellajour.com (une vérification d'identité peut être demandée) ; réponse dans un délai d'un mois (prorogeable jusqu'à trois). Pour les mineurs photographiés, les droits sont exercés par les représentants légaux.` },
          { kind: 'p', value: `Vous avez le droit d'introduire une réclamation auprès de la CNPD (Comissão Nacional de Proteção de Dados, www.cnpd.pt).` },
        ],
      },
      {
        heading: `12. Documentation interne et évolution`,
        blocks: [
          { kind: 'p', value: `Bellajour tient un registre des activités de traitement (art. 30).` },
          { kind: 'p', value: `Toute évolution future, notamment une reconnaissance des visages ou une application mobile, fera l'objet d'une information actualisée et, le cas échéant, d'un nouveau consentement spécifique avant sa mise en œuvre.` },
          { kind: 'p', value: `Le service est proposé au sein de l'Union européenne ; toute extension hors UE donnera lieu à une mise à jour de la présente politique.` },
        ],
      },
    ],
  },
  pt: {
    title: `Política de privacidade`,
    lastUpdated: `Versão 3.2 — Em vigor em 01/12/2026`,
    intro: [
      `MISTÉRIO HERMÉTICO, LDA · NIPC 519443284`,
      `Texto de referência (versão portuguesa), juridicamente prevalecente. As traduções para francês e inglês são meramente informativas. Esta política complementa as Condições Gerais de Venda, às quais está ligada (RGPD, art. 13.º e 14.º).`,
    ],
    sections: [
      {
        heading: `1. Quem é responsável pelos seus dados`,
        blocks: [
          { kind: 'p', value: `O responsável pelo tratamento é a MISTÉRIO HERMÉTICO, LDA (marca Bellajour), NIPC 519443284, com sede no Beco de Santa Helena, 21A, 2.º, 1100-117 Lisboa, Portugal.` },
          { kind: 'p', value: `A Bellajour é responsável pelo tratamento de todas as suas operações, incluindo o tratamento das fotografias que nos transmite para produzir o seu álbum: é a Bellajour que decide as finalidades e os meios. A Bellajour não é subcontratante do cliente.` },
          { kind: 'p', value: `Contacto em matéria de proteção de dados: contact@bellajour.com.` },
          { kind: 'p', value: `Encarregado da Proteção de Dados (EPD/DPO): a designação de um EPD não é obrigatória no lançamento (não existe tratamento em larga escala na aceção do artigo 37.º do RGPD). Qualquer pedido relativo aos seus dados é tratado através de contact@bellajour.com.` },
        ],
      },
      {
        heading: `2. As suas responsabilidades sobre o conteúdo que nos confia`,
        blocks: [
          { kind: 'p', value: `Ao carregar fotografias, garante dispor de todos os direitos necessários: direito à imagem das pessoas retratadas, autoridade parental ou autorizações relativas a menores fotografados, e direitos de propriedade intelectual. Para um uso puramente pessoal, as suas fotografias estão, em princípio, abrangidas pela exceção doméstica (art. 2.º, n.º 2, al. c) do RGPD); mas a partir da sua transmissão à Bellajour para produção, é a Bellajour que trata os dados e por eles responde.` },
        ],
      },
      {
        heading: `3. Que dados, para que finalidades, com que base legal`,
        blocks: [
          { kind: 'table', columns: [`Categoria de dados`, `Finalidade`, `Base legal (RGPD)`], rows: [
            [`Nome, e-mail, morada postal`, `Encomenda, entrega, faturação, apoio ao cliente`, `Execução do contrato (art. 6.1.b)`],
            [`Conta de cliente (e-mail, palavra-passe cifrada ou início de sessão com a Google)`, `Acesso facultativo aos seus números a partir de um espaço pessoal`, `Execução do contrato (6.1.b)`],
            [`Dados de pagamento (via Stripe)`, `Processamento do pagamento, prevenção da fraude`, `Execução do contrato / obrigação legal (6.1.b / 6.1.c)`],
            [`Fotografias e conteúdos carregados`, `Produção do álbum de acordo com as suas especificações (triagem, seleção, composição, capa, ficheiro HD)`, `Execução do contrato (6.1.b)`],
            [`Informações contidas nas suas fotografias (data, aparelho, coordenadas GPS)`, `Ordenar as fotografias pela cronologia da viagem ou do evento e identificar os lugares`, `Execução do contrato (6.1.b)`],
            [`Histórico de encomendas`, `Conta de cliente, apoio ao cliente, garantias legais`, `Execução do contrato / obrigação legal`],
            [`Dados de faturação (nome, morada, NIF se fornecido, montante)`, `Emissão das faturas certificadas`, `Obrigação legal (6.1.c)`],
            [`Provas de encomenda e de validação (versão das CGV aceite e registo temporal da aceitação, registo temporal do carregamento, registo temporal e versão da validação da maquete, identificador da transação Stripe)`, `Prova do consentimento, gestão de litígios e obrigações contabilísticas`, `Obrigação legal (6.1.c) e interesse legítimo (6.1.f)`],
            [`Registos de ligação, endereço IP`, `Segurança técnica, prevenção de fraudes`, `Interesse legítimo (6.1.f)`],
            [`E-mail (newsletter)`, `Marketing direto`, `Consentimento (caixa dedicada) — ou soft opt-in para cliente existente (ver §8)`],
            [`Dados de sessão (carrinho)`, `Funcionamento do sítio`, `Necessidade técnica`],
          ] },
        ],
      },
      {
        heading: `4. O tratamento automatizado das suas fotografias (transparência)`,
        blocks: [
          { kind: 'p', value: `Para compor o seu álbum, as suas fotografias são objeto de uma análise automatizada: triagem, classificação de qualidade, seleção e paginação. Cópias reduzidas das suas fotografias podem ser analisadas por um serviço de inteligência artificial (OpenAI, ver §9) para descrever o que mostram (cena, momento, número de pessoas) e ajudar o atelier a ordená-las. A capa é sempre composta a partir de uma das suas fotografias: nenhuma imagem é gerada.` },
          { kind: 'p', value: `A base legal é a execução do contrato (art. 6.1.b).` },
          { kind: 'p', value: `Esta composição não produz efeito jurídico nem efeito significativo sobre si na aceção do art. 22.º do RGPD: existe controlo humano e o cliente valida a maquete final.` },
          { kind: 'p', value: `Conformidade Regulamento da IA (Reg. (UE) 2024/1689): o motor não é um sistema de risco elevado e não procede a qualquer identificação nem categorização biométrica.` },
          { kind: 'p', value: `Sem reutilização das suas fotografias para outros fins (marketing, treino de IA, portefólio) sem o seu consentimento separado, explícito e específico.` },
        ],
      },
      {
        heading: `5. Sem reconhecimento dos rostos`,
        blocks: [
          { kind: 'p', value: `A Bellajour não pratica qualquer reconhecimento facial: nenhum gabarito de rosto é calculado, nenhuma pessoa é identificada e não é tratado qualquer dado biométrico na aceção do artigo 9.º do RGPD. A análise descrita no §4 pode contar as pessoas presentes numa fotografia, sem nunca as reconhecer de uma fotografia para outra.` },
          { kind: 'p', value: `Se tal função vier um dia a ser proposta, será objeto de informação prévia e de um consentimento explícito, separado e facultativo.` },
        ],
        },
        {
        heading: `6. Fotografias potencialmente «reveladoras» e fotografias de crianças`,
        blocks: [
          { kind: 'p', value: `6.1 Uma fotografia pode revelar indiretamente uma origem, convicções, um estado de saúde ou uma orientação. A Bellajour trata estes conteúdos com base na execução do contrato (art. 6.1.b), sem explorar nem deduzir qualquer atributo sensível, e aplica medidas reforçadas de minimização e de acesso restrito.` },
          { kind: 'p', value: `6.2 Quanto às fotografias de crianças fornecidas por um adulto: o cliente garante dispor da autoridade parental ou das autorizações necessárias; a Bellajour aplica medidas de segurança e prazos de conservação reforçados (§7).` },
          { kind: 'p', value: `6.3 Menores. O serviço não se destina a pessoas com menos de 18 anos; não é aberta qualquer conta ou encomenda a menor (CGV, art. 2.º).` },
        ],
      },
      {
        heading: `7. Durante quanto tempo conservamos os seus dados`,
        blocks: [
          { kind: 'p', value: `Os prazos abaixo distinguem as obrigações legais portuguesas dos prazos de conservação documentados pela Bellajour (RGPD, art. 5.1.e).` },
          { kind: 'table', columns: [`Dado`, `Conservação`], rows: [
            [`Fotografias carregadas`, `Eliminadas 90 dias após a entrega`],
            [`Ficheiro do álbum concluído (impressão e versão digital)`, `10 anos após a entrega, para a reimpressão ao abrigo das garantias e para o seu descarregamento; nunca reutilizado sem o seu acordo`],
            [`Processo nunca encomendado`, `Fotografias e dados pessoais eliminados 90 dias após o carregamento ou a última atividade, após um e-mail de pré-aviso 7 dias antes (CGV, art. 4.º-A.2)`],
            [`Fotografias de uma Edição coletiva`, `Eliminadas 30 dias após a entrega da edição`],
            [`Conta de cliente`, `Eliminação 3 anos após a última compra ou contacto`],
            [`Encomendas, faturas e provas de validação`, `10 anos — obrigação contabilística e fiscal portuguesa (Código Comercial, art. 40.º; CIVA / SAF-T)`],
            [`Dados de marketing (potenciais clientes)`, `3 anos após o último contacto, ou até à retirada do consentimento`],
            [`Registos técnicos (logs)`, `12 meses`],
          ] },
        ],
      },
      {
        heading: `8. Cookies e comunicações de marketing`,
        blocks: [
          { kind: 'p', value: `8.1 Cookies (Diretiva ePrivacy; Lei 41/2004). O sítio utiliza:` },
          { kind: 'list', items: [
            `cookies estritamente necessários (sessão de acesso à sua conta, segurança): sem necessidade de consentimento, mas declarados;`,
            `nenhum cookie publicitário nem de medição: nem pixel Meta, nem ferramenta de rastreio de terceiros.`,
          ] },
          { kind: 'p', value: `É por isso que o site não apresenta um banner de consentimento. Caso venha a ser acrescentado um cookie sujeito a consentimento, será implementado, antes da sua ativação, um banner que permita aceitar ou recusar com a mesma facilidade.` },
          { kind: 'p', value: `Medição de audiência sem cookies (Vercel Web Analytics). O sítio mede a sua audiência através do Vercel Web Analytics, que não deposita qualquer cookie nem utiliza qualquer identificador persistente. Os dados recolhidos são: a página consultada — os identificadores secretos que figuram em algumas das nossas ligações (acesso à sua encomenda, retoma de um carregamento) são retirados do endereço antes de qualquer envio —, o sítio ou a ligação de proveniência (referenciador), o país e a cidade, o tipo de dispositivo, o navegador e o sistema operativo. Estes dados não são vendidos nem cruzados com os de outros sítios: nenhum identificador permite segui-lo de um sítio para outro. A Vercel intervém aqui na qualidade de subcontratante (§9).` },
          { kind: 'p', value: `8.2 Nenhuma partilha publicitária. A Bellajour não transmite qualquer dado de navegação a uma agência de publicidade.` },
          { kind: 'p', value: `8.3 Newsletter. A inscrição na newsletter (gerida através da Brevo) assenta numa caixa de consentimento dedicada, não pré-selecionada; para um cliente existente, é possível um soft opt-in (Lei 41/2004, art. 13.º, n.º 2). Cada mensagem inclui uma ligação de cancelamento de subscrição simples.` },
        ],
      },
      {
        heading: `9. A quem os seus dados são transmitidos (subcontratantes e transferências)`,
        blocks: [
          { kind: 'p', value: `Cada subcontratante está vinculado por um contrato conforme ao art. 28.º do RGPD (DPA).` },
          { kind: 'table', columns: [`Subcontratante`, `Função`, `Localização`, `Transferência fora da UE`], rows: [
            [`Stripe`, `Pagamento (certificado PCI-DSS)`, `UE / Estados Unidos`, `Sim — DPF / CCT`],
            [`InvoiceXpress`, `Faturação certificada`, `UE (Portugal)`, `Não`],
            [`Supabase`, `Base de dados, contas de cliente, registos de prova`, `União Europeia`, `Não`],
            [`Cloudflare R2`, `Armazenamento das fotografias e do ficheiro HD`, `UE (restrição de jurisdição UE); Cloudflare, Inc. estabelecida nos Estados Unidos`, `Enquadrado DPF / CCT por precaução`],
            [`Vercel`, `Alojamento do sítio e medição de audiência (Vercel Web Analytics)`, `Estados Unidos`, `Sim — DPF / CCT`],
            [`Brevo`, `E-mails transacionais e newsletter`, `UE (França)`, `Não`],
            [`Impressor / subcontratante de produção`, `Produção física dos álbuns`, `União Europeia`, `Não`],
            [`OpenAI`, `Análise automatizada de cópias reduzidas das suas fotografias (§4); a OpenAI não as utiliza para treinar os seus modelos`, `Estados Unidos`, `Sim — DPF / CCT`],
            [`Geoapify`, `Nome dos lugares a partir das coordenadas GPS das suas fotografias e verificação da morada de entrega`, `União Europeia (Alemanha)`, `Não`],
            [`Google`, `Início de sessão na sua conta com a Google, se escolher esta opção`, `Irlanda / Estados Unidos`, `Sim — DPF`],
          ] },
          { kind: 'p', value: `Transferências fora da UE. As transferências para os Estados Unidos (Stripe, Vercel, OpenAI, Google e, se aplicável, Cloudflare) estão cobertas pela decisão de adequação EU-US Data Privacy Framework (DPF) quando o prestador está certificado e, na sua falta ou em complemento, pelas Cláusulas Contratuais-Tipo (CCT) da Comissão Europeia.` },
          { kind: 'p', value: `A Bellajour não vende os seus dados.` },
        ],
      },
      {
        heading: `10. Segurança (art. 32.º do RGPD)`,
        blocks: [
          { kind: 'p', value: `Cifragem em trânsito e em repouso, acesso restrito às fotografias e aos conteúdos, autenticação forte interna, política de habilitação de acessos, registo dos acessos e procedimento de notificação de violações de dados (CNPD no prazo de 72 horas; titulares dos dados em caso de risco elevado).` },
        ],
      },
      {
        heading: `11. Os seus direitos`,
        blocks: [
          { kind: 'p', value: `Dispõe dos direitos de acesso, retificação, apagamento, limitação, oposição (imediata para o marketing direto), portabilidade e retirada do consentimento a qualquer momento (nomeadamente quanto à newsletter).` },
          { kind: 'p', value: `Exercício: contact@bellajour.com (pode ser solicitada uma verificação de identidade); resposta no prazo de um mês (prorrogável até três). Quanto a menores fotografados, os direitos são exercidos pelos representantes legais.` },
          { kind: 'p', value: `Tem o direito de apresentar uma reclamação junto da CNPD (Comissão Nacional de Proteção de Dados, www.cnpd.pt).` },
        ],
      },
      {
        heading: `12. Documentação interna e evolução`,
        blocks: [
          { kind: 'p', value: `A Bellajour mantém um registo das atividades de tratamento (art. 30.º).` },
          { kind: 'p', value: `Qualquer evolução futura, nomeadamente um reconhecimento dos rostos ou uma aplicação móvel, será objeto de informação atualizada e, se for caso disso, de um novo consentimento específico antes da sua implementação.` },
          { kind: 'p', value: `O serviço é proposto no território da União Europeia; qualquer extensão fora da UE dará lugar a uma atualização da presente política.` },
        ],
      },
    ],
  },
  en: {
    title: `Privacy Policy`,
    lastUpdated: `Version 3.2 — Effective 01/12/2026`,
    intro: [
      `MISTÉRIO HERMÉTICO, LDA · NIPC 519443284`,
      `English translation for information only. The legally prevailing version is the Portuguese text; in the event of any discrepancy, the Portuguese text prevails. This policy complements the Terms and Conditions of Sale, to which it is linked (GDPR, Arts. 13 and 14).`,
    ],
    sections: [
      {
        heading: `1. Who is responsible for your data`,
        blocks: [
          { kind: 'p', value: `The data controller is MISTÉRIO HERMÉTICO, LDA (Bellajour brand), NIPC 519443284, with registered office at Beco de Santa Helena, 21A, 2.º, 1100-117 Lisbon, Portugal.` },
          { kind: 'p', value: `Bellajour is the controller for all of its operations, including the processing of the photos you send us to produce your album: it is Bellajour that decides the purposes and means. Bellajour is not the customer's processor.` },
          { kind: 'p', value: `Data protection contact: contact@bellajour.com.` },
          { kind: 'p', value: `Data Protection Officer (DPO): appointing a DPO is not mandatory at launch (no large-scale processing within the meaning of Article 37 GDPR). Any request regarding your data is handled via contact@bellajour.com.` },
        ],
      },
      {
        heading: `2. Your responsibilities for the content you entrust to us`,
        blocks: [
          { kind: 'p', value: `When you upload photos, you warrant that you hold all necessary rights: image rights of the persons depicted, parental authority or authorisations for photographed minors, and intellectual property rights. For purely personal use, your photos are in principle covered by the household exemption (Art. 2.2.c GDPR); but from the moment they are transmitted to Bellajour for production, it is Bellajour that processes the data and is accountable for it.` },
        ],
      },
      {
        heading: `3. What data, for what purposes, on what legal basis`,
        blocks: [
          { kind: 'table', columns: [`Data category`, `Purpose`, `Legal basis (GDPR)`], rows: [
            [`Name, email, postal address`, `Order, delivery, invoicing, customer service`, `Performance of the contract (Art. 6.1.b)`],
            [`Customer account (email, encrypted password or Google sign-in)`, `Optional access to your issues from a personal space`, `Performance of the contract (6.1.b)`],
            [`Payment data (via Stripe)`, `Payment processing, fraud prevention`, `Performance of the contract / legal obligation (6.1.b / 6.1.c)`],
            [`Uploaded photos and content`, `Production of the album to your specifications (sorting, selection, composition, cover, HD file)`, `Performance of the contract (6.1.b)`],
            [`Information contained in your photos (date, device, GPS coordinates)`, `Ordering photos along the timeline of the trip or event and naming places`, `Performance of the contract (6.1.b)`],
            [`Order history`, `Customer account, customer service, legal guarantees`, `Performance of the contract / legal obligation`],
            [`Invoicing data (name, address, tax number if provided, amount)`, `Issuance of certified invoices`, `Legal obligation (6.1.c)`],
            [`Order and validation evidence (version of the T&Cs accepted and timestamp of acceptance, timestamp of upload, timestamp and version of proof validation, Stripe transaction identifier)`, `Proof of consent, dispute management and accounting obligations`, `Legal obligation (6.1.c) and legitimate interest (6.1.f)`],
            [`Connection logs, IP address`, `Technical security, fraud prevention`, `Legitimate interest (6.1.f)`],
            [`Email (newsletter)`, `Marketing`, `Consent (dedicated checkbox) — or soft opt-in for an existing customer (see §8)`],
            [`Session data (cart)`, `Operation of the site`, `Technical necessity`],
          ] },
        ],
      },
      {
        heading: `4. The automated processing of your photos (transparency)`,
        blocks: [
          { kind: 'p', value: `To compose your album, your photos undergo automated analysis: sorting, quality scoring, selection and layout. Reduced copies of your photos may be analysed by an artificial intelligence service (OpenAI, see §9) to describe what they show (scene, moment, number of people) and help the atelier order them. The cover is always composed from one of your photos: no image is generated.` },
          { kind: 'p', value: `The legal basis is performance of the contract (Art. 6.1.b).` },
          { kind: 'p', value: `This composition does not produce legal or significant effects on you within the meaning of Art. 22 GDPR: there is human control and you validate the final proof.` },
          { kind: 'p', value: `AI Act compliance (Reg. (EU) 2024/1689): the engine is not a high-risk system and carries out no biometric identification or categorisation.` },
          { kind: 'p', value: `No reuse of your photos for other purposes (marketing, AI training, portfolio) without your separate, explicit and specific consent.` },
        ],
      },
      {
        heading: `5. No facial recognition`,
        blocks: [
          { kind: 'p', value: `Bellajour does not carry out any facial recognition: no facial template is computed, no person is identified and no biometric data within the meaning of Article 9 GDPR is processed. The analysis described in §4 may count the people present in a photo, without ever recognising them from one photo to another.` },
          { kind: 'p', value: `Should such a feature ever be offered, it would be subject to prior information and to explicit, separate and optional consent.` },
        ],
        },
        {
        heading: `6. Potentially "revealing" photos and photos of children`,
        blocks: [
          { kind: 'p', value: `6.1 A photo may indirectly reveal an origin, beliefs, a health condition or an orientation. Bellajour processes this content on the basis of performance of the contract (Art. 6.1.b), without exploiting or inferring any sensitive attribute, and applies enhanced minimisation and restricted-access measures.` },
          { kind: 'p', value: `6.2 For photos of children provided by an adult: the customer warrants that they hold parental authority or the necessary authorisations; Bellajour applies enhanced security measures and retention periods (§7).` },
          { kind: 'p', value: `6.3 Minors. The service is not intended for persons under 18; no account or order is opened for a minor (T&Cs, Art. 2).` },
        ],
      },
      {
        heading: `7. How long we keep your data`,
        blocks: [
          { kind: 'p', value: `The periods below distinguish Portuguese legal obligations from retention choices documented by Bellajour (GDPR, Art. 5.1.e).` },
          { kind: 'table', columns: [`Data`, `Retention`], rows: [
            [`Uploaded photos`, `Deleted 90 days after delivery`],
            [`File of the finished album (print and digital version)`, `10 years after delivery, for reprinting under the guarantees and for your download; never reused without your agreement`],
            [`File never ordered`, `Photos and personal data deleted 90 days after the upload or the last activity, following a notice email 7 days before (T&Cs, Art. 4a.2)`],
            [`Photos of a Collective Edition`, `Deleted 30 days after delivery of the edition`],
            [`Customer account`, `Deletion 3 years after the last purchase or contact`],
            [`Orders, invoices and validation evidence`, `10 years — Portuguese accounting and tax obligation (Commercial Code, Art. 40; CIVA / SAF-T)`],
            [`Marketing data (prospects)`, `3 years after the last contact, or until consent is withdrawn`],
            [`Technical logs`, `12 months`],
          ] },
        ],
      },
      {
        heading: `8. Cookies and marketing communications`,
        blocks: [
          { kind: 'p', value: `8.1 Cookies (ePrivacy Directive; Law 41/2004). The site uses:` },
          { kind: 'list', items: [
            `strictly necessary cookies (sign-in session to your account, security): no consent required, but declared;`,
            `no advertising or measurement cookie: no Meta pixel and no third-party tracking tool.`,
          ] },
          { kind: 'p', value: `This is why the site does not display a consent banner. Should a cookie requiring consent be added, a banner allowing you to accept or refuse with the same ease would be put in place before it is activated.` },
          { kind: 'p', value: `Audience measurement without cookies (Vercel Web Analytics). The site measures its audience via Vercel Web Analytics, which sets no cookie and uses no persistent identifier. The data collected is: the page viewed — the secret identifiers appearing in some of our links (access to your order, resuming an upload) are removed from the address before any transmission —, the referring site or link, the country and city, the device type, the browser and the operating system. This data is not sold and is not cross-referenced with data from other sites: no identifier makes it possible to track you from one site to another. Vercel acts here as a processor (§9).` },
          { kind: 'p', value: `8.2 No advertising sharing. Bellajour does not transmit any browsing data to an advertising network.` },
          { kind: 'p', value: `8.3 Newsletter. Subscription to the newsletter (managed via Brevo) relies on a dedicated consent checkbox, not pre-ticked; for an existing customer, a soft opt-in is possible (Law 41/2004, Art. 13(2)). Each message includes a simple unsubscribe link.` },
        ],
      },
      {
        heading: `9. To whom your data is transmitted (processors and transfers)`,
        blocks: [
          { kind: 'p', value: `Each processor is bound by a contract compliant with Art. 28 GDPR (DPA).` },
          { kind: 'table', columns: [`Processor`, `Role`, `Location`, `Transfer outside the EU`], rows: [
            [`Stripe`, `Payment (PCI-DSS certified)`, `EU / United States`, `Yes — DPF / SCC`],
            [`InvoiceXpress`, `Certified invoicing`, `EU (Portugal)`, `No`],
            [`Supabase`, `Database, customer accounts, evidence records`, `European Union`, `No`],
            [`Cloudflare R2`, `Storage of photos and HD file`, `EU (EU jurisdiction restriction); Cloudflare, Inc. established in the United States`, `Framed by DPF / SCC as a precaution`],
            [`Vercel`, `Website hosting and audience measurement (Vercel Web Analytics)`, `United States`, `Yes — DPF / SCC`],
            [`Brevo`, `Transactional emails and newsletter`, `EU (France)`, `No`],
            [`Printer / production subcontractor`, `Physical production of the albums`, `European Union`, `No`],
            [`OpenAI`, `Automated analysis of reduced copies of your photos (§4); OpenAI does not use them to train its models`, `United States`, `Yes — DPF / SCC`],
            [`Geoapify`, `Naming places from the GPS coordinates of your photos and checking the delivery address`, `European Union (Germany)`, `No`],
            [`Google`, `Sign-in to your account with Google, if you choose this option`, `Ireland / United States`, `Yes — DPF`],
          ] },
          { kind: 'p', value: `Transfers outside the EU. Transfers to the United States (Stripe, Vercel, OpenAI, Google, and where applicable Cloudflare) are covered by the EU-US Data Privacy Framework (DPF) adequacy decision where the provider is certified and, failing that or in addition, by the European Commission's Standard Contractual Clauses (SCC).` },
          { kind: 'p', value: `Bellajour does not sell your data.` },
        ],
      },
      {
        heading: `10. Security (Art. 32 GDPR)`,
        blocks: [
          { kind: 'p', value: `Encryption in transit and at rest, restricted access to photos and content, internal strong authentication, access authorisation policy, access logging and a data breach notification procedure (CNPD within 72 hours; data subjects in the event of high risk).` },
        ],
      },
      {
        heading: `11. Your rights`,
        blocks: [
          { kind: 'p', value: `You have the rights of access, rectification, erasure, restriction, objection (immediate for direct marketing), portability and withdrawal of consent at any time (in particular for the newsletter).` },
          { kind: 'p', value: `Exercise: contact@bellajour.com (an identity check may be requested); response within one month (extendable up to three). For photographed minors, the rights are exercised by the legal representatives.` },
          { kind: 'p', value: `You have the right to lodge a complaint with the CNPD (Comissão Nacional de Proteção de Dados, www.cnpd.pt).` },
        ],
      },
      {
        heading: `12. Internal documentation and evolution`,
        blocks: [
          { kind: 'p', value: `Bellajour maintains a record of processing activities (Art. 30).` },
          { kind: 'p', value: `Any future evolution, in particular facial recognition or a mobile application, will be the subject of updated information and, where applicable, a new specific consent before its implementation.` },
          { kind: 'p', value: `The service is offered within the European Union; any extension outside the EU will give rise to an update of this policy.` },
        ],
      },
    ],
  },
}
