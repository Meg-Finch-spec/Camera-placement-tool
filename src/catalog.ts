import catalog from './productCatalog.json';
import {newModel} from './models';
import {productImage} from './report';
import type {Camera,CameraModel} from './model';
export const productCatalog=catalog;

export async function catalogModel(name: string): Promise<CameraModel> {
  const spec = catalog.find(entry => entry.name === name);
  if (!spec) throw new Error('型号不存在');

  const type = spec.type as Camera['type'];
  const model = { ...newModel(spec.name, type, spec.color), ...spec, type };
  if (!spec.image) return model;

  try {
    const response = await fetch(spec.image);
    if (!response.ok) return model;
    const blob = await response.blob();
    const image = await productImage(new File([blob], spec.name, { type: blob.type }));
    return { ...model, productImage: image };
  } catch {
    // Optional product photos may be absent in a fresh checkout.
    return model;
  }
}
