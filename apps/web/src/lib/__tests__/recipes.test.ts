import {
  uploadRecipeFile,
  getRecipeFileUrl,
  createRecipe,
  fetchRecipes,
  fetchRecipeById,
  deleteRecipe,
} from '../recipes';

function makeDbMock(handlers: Record<string, any> = {}) {
  const chain: any = {
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    single: jest.fn(),
    maybeSingle: jest.fn(),
    ...handlers,
  };
  const from = jest.fn().mockReturnValue(chain);
  return { from, chain };
}

function makeStorageMock(handlers: Record<string, any> = {}) {
  const bucket: any = {
    upload: jest.fn().mockResolvedValue({ error: null }),
    createSignedUrl: jest.fn().mockResolvedValue({ data: { signedUrl: 'https://signed' }, error: null }),
    remove: jest.fn().mockResolvedValue({ error: null }),
    ...handlers,
  };
  const storage = { from: jest.fn().mockReturnValue(bucket) };
  return { storage, bucket };
}

describe('recipes lib', () => {
  describe('uploadRecipeFile', () => {
    it('uploads file under userId path prefix', async () => {
      const { storage, bucket } = makeStorageMock();
      const file = new File(['hello'], 'Grandmas Lasagna.jpg', { type: 'image/jpeg' });

      const result = await uploadRecipeFile({ storage } as any, 'user-1', file);

      expect(bucket.upload).toHaveBeenCalled();
      const [path, uploadedFile, opts] = bucket.upload.mock.calls[0];
      expect(path).toMatch(/^user-1\/\d+-grandmas-lasagna\.jpg$/);
      expect(uploadedFile).toBe(file);
      expect(opts.contentType).toBe('image/jpeg');
      expect(opts.upsert).toBe(false);
      expect(result.type).toBe('image/jpeg');
      expect(result.name).toBe('Grandmas Lasagna.jpg');
    });

    it('throws on upload error', async () => {
      const { storage } = makeStorageMock({
        upload: jest.fn().mockResolvedValue({ error: new Error('nope') }),
      });
      const file = new File(['x'], 'x.png', { type: 'image/png' });

      await expect(uploadRecipeFile({ storage } as any, 'u', file)).rejects.toThrow('nope');
    });
  });

  describe('getRecipeFileUrl', () => {
    it('returns signed URL', async () => {
      const { storage, bucket } = makeStorageMock();

      const url = await getRecipeFileUrl({ storage } as any, 'user-1/file.jpg', 60);

      expect(bucket.createSignedUrl).toHaveBeenCalledWith('user-1/file.jpg', 60);
      expect(url).toBe('https://signed');
    });
  });

  describe('createRecipe', () => {
    it('inserts and returns the created recipe', async () => {
      const created = { recipe_id: 'r1', title: 'Kale Caesar' };
      const { from, chain } = makeDbMock({
        single: jest.fn().mockResolvedValue({ data: created, error: null }),
      });

      const result = await createRecipe({ from } as any, 'user-1', {
        title: 'Kale Caesar',
        ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }],
        instructions: 'Massage it.',
        prep_complexity: 'Easy',
      });

      expect(from).toHaveBeenCalledWith('recipes');
      const payload = chain.insert.mock.calls[0][0];
      expect(payload.user_id).toBe('user-1');
      expect(payload.title).toBe('Kale Caesar');
      expect(payload.tags).toEqual([]);
      expect(result).toEqual(created);
    });

    it('stores source file metadata when provided', async () => {
      const { from, chain } = makeDbMock({
        single: jest.fn().mockResolvedValue({ data: {}, error: null }),
      });

      await createRecipe({ from } as any, 'u', {
        title: 't',
        ingredients: [],
        instructions: 'i',
        prep_complexity: 'Easy',
        source_file_path: 'u/f.jpg',
        source_file_type: 'image/jpeg',
        source_file_name: 'f.jpg',
      });

      const payload = chain.insert.mock.calls[0][0];
      expect(payload.source_file_path).toBe('u/f.jpg');
      expect(payload.source_file_type).toBe('image/jpeg');
      expect(payload.source_file_name).toBe('f.jpg');
    });

    it('stores source_url when provided', async () => {
      const { from, chain } = makeDbMock({
        single: jest.fn().mockResolvedValue({ data: {}, error: null }),
      });

      await createRecipe({ from } as any, 'u', {
        title: 't',
        ingredients: [],
        instructions: 'i',
        prep_complexity: 'Easy',
        source_url: 'https://cooking.nytimes.com/recipes/123',
      });

      const payload = chain.insert.mock.calls[0][0];
      expect(payload.source_url).toBe('https://cooking.nytimes.com/recipes/123');
    });

    it('stores null source_url when not provided', async () => {
      const { from, chain } = makeDbMock({
        single: jest.fn().mockResolvedValue({ data: {}, error: null }),
      });

      await createRecipe({ from } as any, 'u', {
        title: 't',
        ingredients: [],
        instructions: 'i',
        prep_complexity: 'Easy',
      });

      const payload = chain.insert.mock.calls[0][0];
      expect(payload.source_url).toBeNull();
    });
  });

  describe('fetchRecipes', () => {
    it('returns recipes ordered by created_at desc', async () => {
      const recipes = [{ recipe_id: '1' }];
      const { from, chain } = makeDbMock({
        order: jest.fn().mockResolvedValue({ data: recipes, error: null }),
      });

      const result = await fetchRecipes({ from } as any);

      expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false });
      expect(result).toEqual(recipes);
    });
  });

  describe('fetchRecipeById', () => {
    it('returns the recipe when found', async () => {
      const recipe = { recipe_id: 'r1' };
      const { from, chain } = makeDbMock({
        maybeSingle: jest.fn().mockResolvedValue({ data: recipe, error: null }),
      });

      const result = await fetchRecipeById({ from } as any, 'r1');

      expect(chain.eq).toHaveBeenCalledWith('recipe_id', 'r1');
      expect(result).toEqual(recipe);
    });

    it('returns null when not found', async () => {
      const { from } = makeDbMock({
        maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
      });

      const result = await fetchRecipeById({ from } as any, 'nope');
      expect(result).toBeNull();
    });
  });

  describe('updateRecipe', () => {
    it('only includes fields present in the patch', async () => {
      const { from, chain } = makeDbMock({
        single: jest.fn().mockResolvedValue({ data: { recipe_id: 'r1' }, error: null }),
      });

      const { updateRecipe } = await import('../recipes');

      await updateRecipe({ from } as any, 'r1', {
        title: 'New Title',
        source_url: 'https://example.com/x',
      } as any);

      const payload = chain.update.mock.calls[0][0];
      expect(payload.title).toBe('New Title');
      expect(payload.source_url).toBe('https://example.com/x');
      expect(payload).not.toHaveProperty('instructions');
      expect(chain.eq).toHaveBeenCalledWith('recipe_id', 'r1');
    });

    it('converts empty strings to null', async () => {
      const { from, chain } = makeDbMock({
        single: jest.fn().mockResolvedValue({ data: {}, error: null }),
      });
      const { updateRecipe } = await import('../recipes');

      await updateRecipe({ from } as any, 'r1', { source_url: '', description: '' } as any);

      const payload = chain.update.mock.calls[0][0];
      expect(payload.source_url).toBeNull();
      expect(payload.description).toBeNull();
    });
  });

  describe('deleteRecipe', () => {
    it('deletes row and source file when path given', async () => {
      const { from, chain } = makeDbMock({
        eq: jest.fn().mockResolvedValue({ error: null }),
      });
      const { storage, bucket } = makeStorageMock();

      await deleteRecipe({ from, storage } as any, 'r1', 'user-1/file.jpg');

      expect(bucket.remove).toHaveBeenCalledWith(['user-1/file.jpg']);
      expect(chain.delete).toHaveBeenCalled();
      expect(chain.eq).toHaveBeenCalledWith('recipe_id', 'r1');
    });

    it('skips storage removal when no path', async () => {
      const { from } = makeDbMock({
        eq: jest.fn().mockResolvedValue({ error: null }),
      });
      const { storage, bucket } = makeStorageMock();

      await deleteRecipe({ from, storage } as any, 'r1');

      expect(bucket.remove).not.toHaveBeenCalled();
    });
  });
});
