import React from 'react';
import {
  View,
  StyleSheet,
  Text as RNText,
  TextInput,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import {
  fetchPlacePredictions,
  fetchPlaceDetails,
  startNewPlacesSession,
  type PlaceAutocompletePrediction,
} from '../../services/placesService';
import { useTheme } from '../../hooks';
import { FONT_SIZES, SPACING } from '../../constants';

/**
 * Structured place data resolved from a Google Places "Place Details" call,
 * shaped to line up 1:1 with the backend `addresses` table's Google-derived
 * columns: google_place_id, formatted_address, latitude, longitude,
 * postal_code, city, state_province, country.
 */
export interface GooglePlaceSelection {
  googlePlaceId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  postalCode?: string;
  city?: string;
  stateProvince?: string;
  country?: string;
  /**
   * `street_number` + `route` joined (e.g. "123 Main St"), for callers that
   * need a plain street-line field (vs. the full `formattedAddress` blob) —
   * e.g. `SmallMovingWizardScreen`'s flat `RfqAddressInput` shape. Falls
   * back to `undefined` if Google didn't return either component (rare,
   * but happens for some rural/PO-box addresses), in which case callers
   * should fall back to `formattedAddress`.
   */
  streetAddress?: string;
  /**
   * Google's place-category tags and raw address components, passed
   * through unmodified so callers can feed this selection straight into
   * `inferPropertyDefaults` (`src/utils/propertyDefaults.ts`) to guess an
   * initial property type — not persisted/submitted anywhere itself.
   */
  types?: string[];
  addressComponents?: AddressComponentLike[];
}

interface AddressComponentLike {
  longText?: string;
  shortText?: string;
  types: string[];
}

// Parses the Places API (New) `addressComponents` array into the discrete
// fields the backend needs for tax/dispatch logic (postal_code, city,
// state_province, country), rather than storing only the opaque
// `formattedAddress` blob.
function parseAddressComponents(components: AddressComponentLike[] | null = []) {
  const findByType = (type: string) =>
    (components ?? []).find((c) => c.types?.includes(type));

  const streetNumber = findByType('street_number')?.longText;
  const route = findByType('route')?.longText;
  const streetAddress = [streetNumber, route].filter(Boolean).join(' ') || undefined;

  return {
    postalCode: findByType('postal_code')?.longText,
    city: findByType('locality')?.longText ?? findByType('postal_town')?.longText,
    stateProvince: findByType('administrative_area_level_1')?.longText,
    country: findByType('country')?.longText,
    streetAddress,
  };
}

interface AddressAutocompleteInputProps {
  label: string;
  placeholder: string;
  /** Prefill text, e.g. a previously-selected `formattedAddress`. */
  value?: string;
  /**
   * Fired only once the user picks a suggestion and its Place Details have
   * been resolved — this is the point at which we have all the NOT NULL
   * columns (`google_place_id`, `formatted_address`, `latitude`,
   * `longitude`) required to persist an address row.
   */
  onSelectPlace: (place: GooglePlaceSelection) => void;
  /**
   * Fired when the text input gains focus — purely informational (doesn't
   * affect the dropdown logic above), for callers that need to know which
   * field the user is actively editing (e.g. `<Locations />`'s
   * single-active-accordion, which re-expands a stop's details the moment
   * its address field is focused).
   */
  onFocus?: () => void;
  /**
   * Fired when the user taps the clear (✕) button that appears once the
   * field has text — resets this field's own local text and notifies the
   * parent so it can null out the resolved address too. Omit to hide the
   * clear button entirely (e.g. for fields that don't need it).
   */
  onClear?: () => void;
  /**
   * Stacking order for the suggestion dropdown. When rendering multiple
   * autocomplete fields stacked vertically (e.g. pickup above destination),
   * give the upper field a higher zIndex so its dropdown isn't clipped by
   * the field(s) below it.
   */
  zIndex?: number;
  /**
   * Color overrides for callers that need to match a specific screen's
   * pixel-mandated palette (e.g. `<Locations />`'s `#CBD5E1` input border)
   * rather than the app theme's default colors. Omit to keep the
   * theme-driven defaults.
   */
  borderColor?: string;
  backgroundColor?: string;
}

/**
 * Google Places–backed address input used by the moving-request wizard's
 * "from"/"to" address fields. Calls the "Places API (New)" REST endpoints
 * (`places.googleapis.com/v1`) directly via `src/services/placesService.ts`,
 * rather than the native `react-native-google-places-sdk`, since that
 * wrapper only supports the legacy Places Autocomplete/Details APIs. See
 * `placesService.ts` for the API-key restriction tradeoffs this implies.
 */
export const AddressAutocompleteInput: React.FC<AddressAutocompleteInputProps> = ({
  label,
  placeholder,
  value,
  onSelectPlace,
  onFocus,
  onClear,
  zIndex = 1,
  borderColor,
  backgroundColor,
}) => {
  const { colors } = useTheme();
  const resolvedBorderColor = borderColor ?? colors.border;
  const resolvedBackgroundColor = backgroundColor ?? colors.background;
  const [text, setText] = React.useState(value ?? '');
  // Tracks focus so the resolved address's TextInput can be nudged back to
  // showing its start (street number/name) rather than wherever the OS
  // last scrolled the cursor to (typically the end, e.g. ", Canada") once
  // the field isn't being actively edited.
  const [isFocused, setIsFocused] = React.useState(false);
  const [predictions, setPredictions] = React.useState<PlaceAutocompletePrediction[]>([]);
  const [showDropdown, setShowDropdown] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    setText(value ?? '');
  }, [value]);

  const runPrediction = React.useCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setPredictions([]);
      setShowDropdown(false);
      return;
    }
    setLoading(true);
    try {
      const results = await fetchPlacePredictions(query);
      setPredictions(results);
      setShowDropdown(results.length > 0);
      setApiError(null);
    } catch (error: any) {
      console.warn('Places API (New) fetchPlacePredictions error:', error);
      const message = String(error?.message ?? error);
      if (message.match(/API_KEY|PERMISSION_DENIED|not authorized|NOT_INITIALIZED/i)) {
        setApiError(
          'Address search is misconfigured (API key rejected by Google — check ' +
            'the Places API (New) key restrictions in Google Cloud Console).'
        );
      } else {
        setApiError('Address search is temporarily unavailable. You can still type the address manually.');
      }
      setPredictions([]);
      setShowDropdown(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleChangeText = (newText: string) => {
    setText(newText);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runPrediction(newText), 300);
  };

  const handleSelectPrediction = async (prediction: PlaceAutocompletePrediction) => {
    setShowDropdown(false);
    setText(prediction.description);
    setLoading(true);
    try {
      const place = await fetchPlaceDetails(prediction.placeId);
      if (!place.latitude || !place.longitude || !place.placeId) {
        console.warn('Places API (New): missing coordinate/placeId for selection', place);
        return;
      }
      const parsed = parseAddressComponents(place.addressComponents);
      onSelectPlace({
        googlePlaceId: place.placeId,
        formattedAddress: place.formattedAddress || prediction.description,
        latitude: place.latitude,
        longitude: place.longitude,
        ...parsed,
        types: place.types,
        addressComponents: place.addressComponents,
      });
      setApiError(null);
      startNewPlacesSession();
    } catch (error: any) {
      console.warn('Places API (New) fetchPlaceDetails error:', error);
      setApiError('Could not resolve the selected address. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setText('');
    setPredictions([]);
    setShowDropdown(false);
    setApiError(null);
    onClear?.();
  };

  return (
    <View style={[styles.container, { zIndex }]}>
      {label ? <RNText style={[styles.label, { color: colors.text }]}>{label}</RNText> : null}
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: resolvedBackgroundColor,
            borderColor: resolvedBorderColor,
          },
        ]}
      >
        <TextInput
          style={[styles.textInput, { color: colors.text }]}
          placeholder={placeholder}
          placeholderTextColor={colors.border}
          value={text}
          // Only forced to the start while blurred — leaving it undefined
          // while focused lets the user type/edit/move the cursor normally.
          selection={isFocused ? undefined : { start: 0, end: 0 }}
          onChangeText={handleChangeText}
          onFocus={() => {
            setIsFocused(true);
            setShowDropdown(predictions.length > 0);
            onFocus?.();
          }}
          onBlur={() => setIsFocused(false)}
        />
        {loading && <ActivityIndicator size="small" color={colors.primary} />}
        {!loading && onClear && text.length > 0 && (
          <Pressable onPress={handleClear} hitSlop={8} style={styles.clearButton}>
            <RNText style={{ color: colors.text, opacity: 0.6, fontSize: FONT_SIZES.md }}>✕</RNText>
          </Pressable>
        )}
      </View>
      {showDropdown && predictions.length > 0 && (
        <View
          style={[
            styles.listView,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          {/*
            Plain ScrollView + .map() instead of FlatList: this dropdown is
            rendered inside the wizard's outer (vertical) ScrollView
            (moving-request/index.tsx), and nesting a VirtualizedList-backed
            component (FlatList/SectionList) inside a plain ScrollView with
            the same scroll orientation breaks windowing/other functionality
            (React Native's own "VirtualizedLists should never be nested..."
            warning). Google Places predictions are capped at a small,
            bounded count (~5), so virtualization buys nothing here anyway —
            a plain scrollable list is both correct and simpler.
          */}
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {predictions.map((item) => (
              <Pressable
                key={item.placeId}
                style={[styles.row, { borderBottomColor: colors.border }]}
                onPress={() => handleSelectPrediction(item)}
              >
                <RNText style={{ color: colors.text, fontWeight: '600' }}>
                  {item.primaryText}
                </RNText>
                {item.secondaryText ? (
                  <RNText style={{ color: colors.text, opacity: 0.7, fontSize: FONT_SIZES.xs }}>
                    {item.secondaryText}
                  </RNText>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {apiError && (
        <RNText style={[styles.errorText, { color: '#FF3B30' }]}>{apiError}</RNText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  textInput: {
    flex: 1,
    paddingLeft: SPACING.md,
    paddingRight: 38,
    fontSize: FONT_SIZES.md,
    height: 44,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
  },
  clearButton: {
    paddingHorizontal: SPACING.sm,
  },
  listView: {
    borderWidth: 1,
    borderRadius: 8,
    marginTop: SPACING.xs,
    maxHeight: 220,
  },
  row: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  errorText: {
    fontSize: FONT_SIZES.xs,
    marginTop: SPACING.xs,
  },
});

