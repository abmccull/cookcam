import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Alert } from "react-native";
import { X, RotateCcw, ChefHat } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { cookCamApi } from "../services/cookCamApi";
import LoadingAnimation from "../components/LoadingAnimation";
import CardStack from "../components/CardStack";
import SafeScreen from "../components/SafeScreen";
import { Recipe } from "../utils/recipeTypes";
import logger from "../utils/logger";
import type { AppNavigation, AppRoute } from "../types/navigation";
import { getUnknownErrorMessage } from "../types/navigation";

interface RecipePreview {
  id?: string;
  title?: string;
  description?: string;
  estimatedTime?: number;
  difficulty?: string;
  cuisineType?: string;
}

const { width: _SCREEN_WIDTH, height: _SCREEN_HEIGHT } = Dimensions.get("window");

interface RecipeCardsScreenProps {
  navigation?: AppNavigation;
  route?: AppRoute<{
    ingredients?: Array<string | { name?: string }>;
    preferences?: Record<string, any>;
  }>;
}

const RecipeCardsScreen: React.FC<RecipeCardsScreenProps> = ({
  navigation,
  route}) => {
  const { ingredients = [], preferences = {} } = route?.params || {};

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [rawPreviews, setRawPreviews] = useState<RecipePreview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGeneratingDetailed, setIsGeneratingDetailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [previousRecipeTitles, setPreviousRecipeTitles] = useState<string[]>(
    []);
  const [allDismissedTitles, setAllDismissedTitles] = useState<string[]>([]);

  const generateRecipes = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      logger.info("🚀 Generating new recipe previews...", { preferences });
      logger.debug("📊 Preferences received:", {
        servingSize: preferences.servingSize,
        selectedAppliances: preferences.selectedAppliances,
        mealPrepEnabled: preferences.mealPrepEnabled,
        mealPrepPortions: preferences.mealPrepPortions,
        cookingTime: preferences.cookingTime,
        difficulty: preferences.difficulty,
        dietary: preferences.dietary,
        cuisine: preferences.cuisine});
      const detectedIngredients = ingredients.map((ing: string | { name?: string }) =>
        typeof ing === "string" ? ing : ing.name || "",
      );

      // Map frontend preferences to the structure the backend API expects
      const apiPreferences = {
        cuisinePreferences: preferences.cuisine || [],
        dietaryTags: preferences.dietary || [],
        selectedAppliances: preferences.selectedAppliances || [
          "oven",
          "stove",
          "microwave",
        ],
        servingSize: preferences.servingSize || 2,
        skillLevel: preferences.difficulty || "any",
        timeAvailable: preferences.cookingTime || "any",
        mealPrepEnabled: preferences.mealPrepEnabled || false,
        mealPrepPortions: preferences.mealPrepPortions || null,
        mealType: preferences.mealType || "dinner",
        // Add all previously dismissed recipe titles to avoid duplicates
        excludeRecipes: allDismissedTitles};

      logger.debug("🚀 Sending to backend API:", {
        detectedIngredients,
        userPreferences: apiPreferences,
        excludingRecipes: previousRecipeTitles});

      const response = await cookCamApi.generatePreviews({
        detectedIngredients,
        userPreferences: apiPreferences,
        sessionId: sessionId || undefined, // Include existing session ID if we have one
      });

      if (response.success && response.data?.data?.previews?.length) {
        const { previews, sessionId } = response.data.data;
        setSessionId(sessionId || null);
        setRawPreviews(previews);

        const formattedRecipes: Recipe[] = previews.map(
          (p: RecipePreview, index: number) => ({
            id: p.id || `preview-${sessionId}-${index}`, // Use sessionId for better tracking
            title: p.title || "Untitled recipe",
            description: p.description || "",
            image: `https://via.placeholder.com/400x300/4CAF50/FFFFFF?text=${encodeURIComponent(p.title || "recipe")}`, // Placeholder
            cookingTime: `${p.estimatedTime ?? 0} min`,
            servings: preferences.servingSize || 2,
            difficulty: p.difficulty || "medium",
            tags: [p.cuisineType, "AI Generated"].filter(Boolean) as string[],
            ingredients: [],
            instructions: [],
            // Add preview data for favorites functionality
            previewData: p,
            isPreview: true, // Flag to indicate this is a preview, not a saved recipe
            // ... other fields from your Recipe type
          }));

        setRecipes(formattedRecipes);
        logger.info(`✅ Found ${formattedRecipes.length} recipes.`);

        // Add new recipe titles to dismissed list for future exclusions
        const newTitles = formattedRecipes.map((r) => r.title);
        setAllDismissedTitles((prev) => [...prev, ...newTitles]);
      } else {
        throw new Error("No recipe previews were generated.");
      }
    } catch (e: unknown) {
      logger.error("❌ Recipe generation failed", e);
      setError(getUnknownErrorMessage(e) || "Could not fetch recipes.");
    } finally {
      setIsLoading(false);
    }
  }, [ingredients, preferences, allDismissedTitles]);

  useEffect(() => {
    generateRecipes();
  }, [generateRecipes]);

  // Track when a recipe is swiped
  const handleRecipeSwipe = (recipe: Recipe) => {
    setPreviousRecipeTitles((prev) => [...prev, recipe.title]);
  };

  // Handle cooking a recipe
  const handleCookRecipe = async (recipe: Recipe) => {
    // Track this recipe as swiped
    handleRecipeSwipe(recipe);
    logger.debug("🍳 Starting cook recipe process for:", recipe.title);

    // Find the original preview data using the recipe's ID
    const recipePreviewData = rawPreviews.find(
      (p) => (p.id || `preview-${p.title}`) === recipe.id);

    if (!recipePreviewData || !sessionId) {
      Alert.alert(
        "Error",
        "Unable to generate detailed recipe. Session data is missing.");
      return;
    }

    try {
      // Set loading state FIRST
      setIsGeneratingDetailed(true);
      logger.debug("🔄 Loading animation should now be visible...");

      logger.debug("🍳 Generating detailed recipe for:", recipe.title);

      const detailedResponse = await cookCamApi.generateDetailedRecipe({
        selectedPreview: recipePreviewData,
        sessionId: sessionId});

      logger.debug("📦 Raw detailed recipe response:", {
        success: detailedResponse.success,
        hasData: !!detailedResponse.data,
        dataKeys: detailedResponse.data
          ? Object.keys(detailedResponse.data)
          : [],
        fullResponse: JSON.stringify(detailedResponse, null, 2)});

      // Handle response validation with flexible structure
      const responseData = detailedResponse.data?.data || detailedResponse.data;

      if (detailedResponse.success && responseData?.recipe) {
        const detailedRecipe = responseData.recipe;
        logger.debug("✅ Detailed recipe generated successfully", {
          hasIngredients: !!detailedRecipe.ingredients,
          hasInstructions: !!detailedRecipe.instructions,
          instructionsCount: detailedRecipe.instructions?.length});

        const cookModeRecipe: Recipe = {
          ...recipe,
          ingredients: detailedRecipe.ingredients || recipe.ingredients,
          instructions:
            detailedRecipe.instructions?.map((inst: string | { instruction?: string }, index: number) => ({
              step: index + 1,
              instruction: typeof inst === "string" ? inst : inst.instruction || "",
            })) || [],
          tips: detailedRecipe.tips || []};

        navigation?.navigate("CookMode", {
          recipe: cookModeRecipe,
          sessionId: sessionId,
          detailedRecipeId: responseData.stored_recipe?.id});
      } else {
        logger.error("❌ Invalid response structure:", {
          success: detailedResponse.success,
          hasData: !!detailedResponse.data,
          hasNestedData: !!detailedResponse.data?.data,
          hasRecipe: !!(
            detailedResponse.data?.data?.recipe || detailedResponse.data?.recipe
          ),
          fullResponse: detailedResponse});
        throw new Error("Invalid detailed recipe response format");
      }
    } catch (error) {
      logger.error("❌ Detailed recipe generation failed:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Please try again.";
      Alert.alert("Recipe Generation Failed", errorMessage);
    } finally {
      setIsGeneratingDetailed(false);
      logger.debug("🔄 Loading animation should now be hidden");
    }
  };

  // Handle favoriting a recipe
  const handleFavoriteRecipe = async (recipe: Recipe) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      logger.debug("❤️ Toggling favorite for recipe:", recipe.title);

      // Check if this is a preview recipe (not yet saved)
      if (recipe.isPreview) {
        // First, we need to generate and save the detailed recipe
        const recipePreviewData = rawPreviews.find(
          (p) =>
            (p.id || `preview-${sessionId}-${rawPreviews.indexOf(p)}`) ===
            recipe.id);

        if (!recipePreviewData || !sessionId) {
          throw new Error("Unable to save recipe. Session data is missing.");
        }

        logger.debug("🔄 Generating detailed recipe to save as favorite...");

        const detailedResponse = await cookCamApi.generateDetailedRecipe({
          selectedPreview: recipePreviewData,
          sessionId: sessionId});

        const favoriteResponseData =
          detailedResponse.data?.data || detailedResponse.data;
        if (
          detailedResponse.success &&
          favoriteResponseData?.stored_recipe?.id
        ) {
          const savedRecipeId = favoriteResponseData.stored_recipe.id;
          logger.debug("✅ Recipe saved with ID:", savedRecipeId);

          // Now favorite the saved recipe
          const favoriteResponse =
            await cookCamApi.toggleFavoriteRecipe(savedRecipeId);

          if (favoriteResponse.success) {
            Alert.alert(
              "Added to Favorites! ❤️",
              `Recipe "${recipe.title}" has been saved and added to your favorites!`,
              [{ text: "OK" }]);
          } else {
            throw new Error("Recipe was saved but failed to add to favorites");
          }
        } else {
          throw new Error("Failed to generate detailed recipe");
        }
      } else {
        // This is already a saved recipe, just toggle favorite status
        const response = await cookCamApi.toggleFavoriteRecipe(recipe.id);

        if (response.success) {
          logger.debug("✅ Successfully toggled favorite for:", recipe.title);
          Alert.alert(
            "Success!",
            `Recipe "${recipe.title}" has been ${response.data?.favorited ? "added to" : "removed from"} your favorites!`,
            [{ text: "OK" }]);
        } else {
          throw new Error(response.error || "Failed to update favorite status");
        }
      }
    } catch (error) {
      logger.error("❌ Failed to toggle favorite:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to update favorite status. Please try again.";
      Alert.alert("Error", errorMessage, [{ text: "OK" }]);
    }
  };

  // Handle viewing recipe details
  const handleViewRecipeDetails = (recipe: Recipe) => {
    // Could open a modal or navigate to detail screen
    logger.debug("👁️ Viewing recipe details:", recipe.title);
  };

  // Handle refreshing recipes
  const _handleRefreshRecipes = () => {
    generateRecipes();
  };

  logger.debug("🎯 RecipeCardsScreen render:", {
    recipesCount: recipes.length,
    isLoading,
    isGeneratingDetailed,
    error: !!error,
    hasSessionId: !!sessionId});

  return (
    <SafeScreen style={styles.container} includeBottom={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Recipe Suggestions</Text>
        <Text style={styles.subtitle}>
          {isLoading ? "Finding ideas..." : `${recipes.length} recipes found`}
        </Text>
      </View>

      <View style={styles.contentContainer}>
        {/* Single unified loading animation */}
        {(isLoading || isGeneratingDetailed) && (
          <LoadingAnimation
            visible={true}
            title={
              isGeneratingDetailed
                ? "📝 Perfecting Your Recipe..."
                : "👨‍🍳 Crafting Recipe Ideas..."
            }
            subtitle={
              isGeneratingDetailed
                ? "Crafting step-by-step cooking instructions"
                : "Creating 3 unique dishes just for you"
            }
          />
        )}

        {!isLoading && !isGeneratingDetailed && error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>Oops!</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={generateRecipes}
            >
              <RotateCcw size={18} color="#fff" />
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isLoading && !isGeneratingDetailed && !error && (
          <View style={styles.cardStackContainer}>
            <CardStack
              recipes={recipes}
              onCookRecipe={(recipe) => {
                handleRecipeSwipe(recipe);
                handleCookRecipe(recipe);
              }}
              onFavoriteRecipe={handleFavoriteRecipe}
              onViewRecipeDetails={handleViewRecipeDetails}
              onSwipeLeft={handleRecipeSwipe}
              onRefreshRecipes={generateRecipes}
              isLoading={false}
              onAllCardsComplete={() => {
                logger.info(
                  "🔄 All recipes dismissed, auto-refreshing with exclusions");
                logger.debug("Previous recipe titles:", previousRecipeTitles);
                generateRecipes();
              }}
            />
          </View>
        )}

        {/* Swipe instructions positioned at the bottom of content area */}
        {!isLoading &&
          !isGeneratingDetailed &&
          !error &&
          recipes.length > 0 && (
            <View style={styles.swipeInstructionsContainer}>
              <View style={styles.swipeInstructionCard}>
                <View style={styles.swipeIconContainer}>
                  <X size={18} color="#FF5252" />
                </View>
                <Text style={styles.swipeText}>Swipe left to dismiss</Text>
              </View>
              <View style={styles.swipeInstructionCard}>
                <View style={styles.swipeIconContainer}>
                  <ChefHat size={18} color="#4CAF50" />
                </View>
                <Text style={styles.swipeText}>Swipe right to cook</Text>
              </View>
            </View>
          )}
      </View>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA"},
  header: {
    paddingHorizontal: 20,
    paddingTop: 5,
    paddingBottom: 5,
    alignItems: "center"},
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#2D1B69"},
  subtitle: {
    fontSize: 16,
    color: "#6c757d",
    marginTop: 4},
  contentContainer: {
    flex: 1,
    justifyContent: "flex-start"},
  cardStackContainer: {
    flex: 1,
    marginBottom: 10},
  errorOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000},
  errorContainer: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    margin: 20,
    borderRadius: 16,
    alignItems: "center"},
  errorTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2D1B69",
    marginBottom: 8,
    textAlign: "center"},
  errorText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 16},
  retryButton: {
    backgroundColor: "#FF6B35",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8},
  retryText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600"},
  swipeInstructionsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 20,
    marginTop: "auto", // Push to bottom of the content container
    marginBottom: 20,
    gap: 12},
  swipeInstructionCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3},
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
    gap: 8},
  swipeIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(248, 249, 250, 0.9)",
    alignItems: "center",
    justifyContent: "center"},
  swipeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666"}});

export default RecipeCardsScreen;
