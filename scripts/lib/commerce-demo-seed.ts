import { run, transaction } from "../../src/lib/server/db";

export function seedCommerceDemo() {
  if(process.env.NODE_ENV === 'production') throw new Error('Seed de demonstração disponível apenas em desenvolvimento ou teste.');
  return transaction(() => {
    let businesses=0,products=0,events=0;
    const businessesData = [
      ['Café da Ana','Cafeteria','Cafés especiais e encontros à mesa.','coffee','Ana Ferreira'],
      ['Sabor em Casa','Alimentação','Marmitas e refeições artesanais por encomenda.','food','Bruno Almeida'],
      ['Ateliê Criativo','Artesanato','Presentes e peças artesanais feitos com carinho.','craft','Carla Souza'],
      ['Estampa & Fé','Vestuário','Camisetas e presentes personalizados.','shirt','Daniel Lima'],
      ['Livraria Caminho','Livraria','Livros e leituras para toda a família.','book','Elisa Santos'],
      ['Mesa Compartilhada','Buffet','Coffee breaks e encontros para pequenos grupos.','food','Felipe Costa'],
    ];
    businessesData.forEach(([name,category,description,photo,owner],i)=>{
      const ownerId='demo-commerce-owner-'+i;
      run("INSERT INTO members(id,name,email,roles,approved,churchMember,entrepreneurVerified,source) VALUES(?,?,?,'[\"member_common\"]',1,1,1,'demo') ON CONFLICT(id) DO NOTHING",ownerId,owner,ownerId+'@example.test');
      businesses+=Number(run("INSERT INTO enterprises(id,ownerId,name,category,description,phone,email,website,instagram,neighborhood,status,updatedAt,imageUrl) VALUES(?,?,?,?,?,'','','','','Campo Grande','published',?,?) ON CONFLICT(id) DO NOTHING",'demo-commerce-business-'+i,ownerId,name,category,'Demonstração fictícia. '+description,new Date().toISOString(),'/demo/'+photo+'.jpg').changes);
    });
    const catalog = [
      ['Camiseta Comunidade','Vestuário','Camiseta de algodão para o dia a dia.',4990,'shirt'],
      ['Café da Comunidade','Alimentação','Pacote de café para compartilhar à mesa.',2490,'coffee'],
      ['Livro de devocionais','Livros','Leituras para seus momentos de reflexão.',3590,'book'],
      ['Kit presente artesanal','Presentes','Uma seleção especial para presentear.',5990,'craft'],
      ['Almoço da comunidade','Alimentação','Refeição preparada para nosso encontro.',2500,'food'],
      ['Camiseta voluntários','Vestuário','Camiseta para servir junto com a equipe.',4500,'shirt'],
    ];
    catalog.forEach(([name,category,description,price,photo],i)=>{
      products+=Number(run("INSERT INTO store_products(id,name,category,description,priceCents,stock,preorderEnabled,preorderRules,preorderCapacity,preorderLeadDays,preorderMinQty,preorderMaxQty,rulesVersion,imageUrl) VALUES(?,?,?,?,?,30,0,'',0,0,1,10,1,?) ON CONFLICT(id) DO NOTHING",'demo-commerce-product-'+i,name,category,'Produto fictício para testes. '+description,price,'/demo/'+photo+'.jpg').changes);
    });
    const program = [
      ['Encontro de famílias',7,'free',0,'community'],
      ['Café com empreendedores',14,'paid_public',1500,'coffee'],
      ['Noite de comunhão',21,'free',0,'community'],
      ['Almoço em comunidade',28,'paid_members',2500,'food'],
      ['Oficina criativa',35,'paid_public',2000,'craft'],
      ['Encontro de leitura',-7,'free',0,'book'],
    ];
    program.forEach(([title,days,admission,price,photo],i)=>{
      const start=new Date(); start.setUTCDate(start.getUTCDate()+Number(days)); start.setUTCHours(22,0,0,0);
      const end=new Date(start.getTime()+7200000);
      events+=Number(run("INSERT INTO act_events(id,title,description,location,startAt,endAt,capacity,status,visibility,admission,priceCents,imageUrl) VALUES(?,?,?,'CB Atos 29',?,?,100,'published','public',?,?,?) ON CONFLICT(id) DO NOTHING",'demo-commerce-event-'+i,title,'Evento fictício para testar inscrições e interações. Não representa a programação oficial.',start.toISOString(),end.toISOString(),admission,price,'/demo/'+photo+'.jpg').changes);
    });
    return {businesses,products,events};
  });
}
