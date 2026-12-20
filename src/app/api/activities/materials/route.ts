import { uploadMaterial } from "@/lib/server/activities";
import { MAX_MATERIAL_BYTES } from "@/lib/server/activities/materials";
import { CommunityError, field, valid } from "@/lib/server/validation";
import { checkWrite, credential, failure, headers, options, readLimited } from "../_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const token = await credential();
    checkWrite(request, "multipart/form-data");
    const bytes = await readLimited(request, MAX_MATERIAL_BYTES + 1024 * 1024);
    let data: FormData;
    try {
      data = await new Response(bytes, {
        headers: { "Content-Type": request.headers.get("content-type")! },
      }).formData();
    } catch {
      throw new CommunityError("Formulário de arquivo inválido.");
    }
    const file = data.get("file");
    valid(file instanceof File, "Selecione um arquivo.");
    valid(file.size <= MAX_MATERIAL_BYTES, "O arquivo deve ter até 10 MiB.");
    const { view, range } = options(request);
    return Response.json(
      uploadMaterial(
        token,
        field(data.get("classId"), "turma", true),
        {
          name: file.name,
          type: file.type,
          bytes: new Uint8Array(await file.arrayBuffer()),
        },
        view,
        range,
        {lessonId:field(data.get('lessonId')??'', 'aula',false),description:field(data.get('description')??'', 'descrição',false,1000)},
      ),
      { headers },
    );
  } catch (error) {
    return failure(error);
  }
}
