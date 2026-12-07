import { closeDatabase } from "../src/lib/server/db";
import { seedCommerceDemo } from "./lib/commerce-demo-seed";
import { seedDemo } from "./lib/demo-seed";

try {
  const result=seedDemo();
  const commerce=seedCommerceDemo();
  console.log(`${commerce.businesses} negócios, ${commerce.products} produtos e ${commerce.events} eventos de demonstração.`);
  console.log("Seed fictício concluído. Novos registros:");
  console.log(`${result.members} membros, ${result.cells} células, ${result.ministries} ministérios e ${result.volunteers} voluntários.`);
  console.log(`${result.ebdClasses} turmas de EBD e ${result.ebdEnrollments} matrículas.`);
  console.log(`${result.networks} redes, ${result.coordinators} vínculos de coordenação e ${result.cellCoLeaders} segundos líderes de célula.`);
  console.log("Dados anteriores preservados. Contas fictícias não possuem senha de acesso.");
} catch(error) {
  console.error(error instanceof Error?error.message:"Falha ao criar dados fictícios.");
  process.exitCode=1;
} finally {
  closeDatabase();
}
