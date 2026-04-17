import { formatInstructions } from '../format';

describe('formatInstructions', () => {
  it('returns empty string for null/undefined/empty', () => {
    expect(formatInstructions(null)).toBe('');
    expect(formatInstructions(undefined)).toBe('');
    expect(formatInstructions('')).toBe('');
    expect(formatInstructions('   ')).toBe('');
  });

  it('adds blank lines between inline numbered steps', () => {
    const input = '1. Preheat oven to 400. 2. Mix dry ingredients. 3. Bake for 20 min.';
    const result = formatInstructions(input);

    expect(result).toMatch(/1\. Preheat oven to 400\.\n\n2\. Mix dry ingredients\.\n\n3\. Bake for 20 min\./);
  });

  it('preserves existing newlines between steps', () => {
    const input = '1. Preheat oven.\n\n2. Mix ingredients.\n\n3. Bake.';
    const result = formatInstructions(input);

    expect(result).toBe('1. Preheat oven.\n\n2. Mix ingredients.\n\n3. Bake.');
  });

  it('does not break decimal numbers like 1.5 cups', () => {
    const input = '1. Combine 1.5 cups flour with 0.5 tsp salt. 2. Stir.';
    const result = formatInstructions(input);

    expect(result).toContain('1.5 cups');
    expect(result).toContain('0.5 tsp');
    expect(result).toMatch(/1\. Combine .+\n\n2\. Stir\./);
  });

  it('handles "Step 1:" style', () => {
    const input = 'Step 1: Chop onions. Step 2: Sauté. Step 3: Serve.';
    const result = formatInstructions(input);

    expect(result).toMatch(/Step 1: Chop onions\.\n\nStep 2: Sauté\.\n\nStep 3: Serve\./);
  });

  it('handles bullet-style markers', () => {
    const input = '• Boil water • Add pasta • Cook 10 min';
    const result = formatInstructions(input);

    expect(result.split('\n').length).toBeGreaterThanOrEqual(3);
  });

  it('collapses excessive blank lines', () => {
    const input = '1. First.\n\n\n\n2. Second.';
    const result = formatInstructions(input);

    expect(result).toBe('1. First.\n\n2. Second.');
  });
});
