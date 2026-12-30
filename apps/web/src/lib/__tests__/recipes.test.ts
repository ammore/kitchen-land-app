import {
  uploadRecipeFile,
  getRecipeFileUrl,
  createRecipe,
  fetchRecipes,
  fetchRecipeById,
  updateRecipe,
  deleteRecipe,
} from '../recipes';

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

beforeEach(() => {
  mockFetch.mockReset();
});

describe('recipes lib', () => {
  describe('uploadRecipeFile', () => {
    it('requests a presigned upload URL and PUTs the file to S3', async () => {
      mockFetch
        .mockResolvedValueOnce(
          jsonResponse({ path: 'u1/123-lasagna.jpg', uploadUrl: 'https://s3.example/put' })
        )
        .mockResolvedValueOnce({ ok: true, status: 200 });

      const file = new File(['hello'], 'Grandmas Lasagna.jpg', { type: 'image/jpeg' });
      const result = await uploadRecipeFile(file);

      expect(mockFetch).toHaveBeenNthCalledWith(
        1,
        '/api/recipes/files',
        expect.objectContaining({ method: 'POST' })
      );
      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        'https://s3.example/put',
        expect.objectContaining({ method: 'PUT', body: file })
      );
      expect(result).toEqual({
        path: 'u1/123-lasagna.jpg',
        type: 'image/jpeg',
        name: 'Grandmas Lasagna.jpg',
      });
    });

    it('throws on S3 PUT failure', async () => {
      mockFetch
        .mockResolvedValueOnce(
          jsonResponse({ path: 'u1/x.png', uploadUrl: 'https://s3.example/put' })
        )
        .mockResolvedValueOnce({ ok: false, status: 403 });

      const file = new File(['x'], 'x.png', { type: 'image/png' });
      await expect(uploadRecipeFile(file)).rejects.toThrow('Failed to upload file');
    });
  });

  describe('getRecipeFileUrl', () => {
    it('fetches a signed download URL', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ url: 'https://s3.example/get' }));

      const url = await getRecipeFileUrl('u1/file.jpg', 60);

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/recipes/files?path=u1%2Ffile.jpg&expiresIn=60',
        { cache: 'no-store' }
      );
      expect(url).toBe('https://s3.example/get');
    });
  });

  describe('createRecipe', () => {
    it('POSTs and returns the created recipe', async () => {
      const created = { recipe_id: 'r1', title: 'Kale Caesar' };
      mockFetch.mockResolvedValueOnce(jsonResponse({ recipe: created }, true, 201));

      const result = await createRecipe({
        title: 'Kale Caesar',
        ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }],
        instructions: 'Massage it.',
        prep_complexity: 'Easy',
      });

      const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(payload.title).toBe('Kale Caesar');
      expect(payload.tags).toEqual([]);
      expect(payload.source_url).toBeNull();
      expect(result).toEqual(created);
    });
  });

  describe('fetchRecipes', () => {
    it('returns recipes from /api/recipes', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ recipes: [{ recipe_id: '1' }] }));
      expect(await fetchRecipes()).toEqual([{ recipe_id: '1' }]);
    });
  });

  describe('fetchRecipeById', () => {
    it('returns the recipe or null', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ recipe: { recipe_id: 'r1' } }));
      expect(await fetchRecipeById('r1')).toEqual({ recipe_id: 'r1' });

      mockFetch.mockResolvedValueOnce(jsonResponse({ recipe: null }));
      expect(await fetchRecipeById('nope')).toBeNull();
    });
  });

  describe('updateRecipe', () => {
    it('only sends fields present in patch and converts empty strings to null', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ recipe: { recipe_id: 'r1' } }));

      await updateRecipe('r1', { title: 'New Title', source_url: '' });

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe('/api/recipes/r1');
      expect(init.method).toBe('PATCH');
      const payload = JSON.parse(init.body);
      expect(payload).toEqual({ title: 'New Title', source_url: null });
    });
  });

  describe('deleteRecipe', () => {
    it('DELETEs the recipe by id', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ ok: true }));
      await deleteRecipe('r1');
      expect(mockFetch).toHaveBeenCalledWith('/api/recipes/r1', { method: 'DELETE' });
    });
  });
});
